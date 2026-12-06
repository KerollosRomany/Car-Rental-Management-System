using System.Security.Claims;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using wayfare_backend.DTOs.Rentals;
using wayfare_backend.Enums.CarEnums;
using wayfare_backend.Enums.RentalEnums;
using wayfare_backend.Models;
using wayfare_backend.Services;

namespace wayfare_backend.Controllers
{
    [ApiController]
    [Authorize(Roles = "Customer")]
    [Route("api/[controller]")]
    public class RentalController : ControllerBase
    {
        private readonly AppDbContext _context;
        private readonly IRentalRulesService _rentalRulesService;
        private readonly ICustomerRentalService _rentalService;

        public RentalController(AppDbContext context, IRentalRulesService rentalRulesService, ICustomerRentalService rentalService)
        {
            _context = context;
            _rentalRulesService = rentalRulesService;
            _rentalService = rentalService;
        }

        // Post /api/Rental
        [HttpPost]
        public async Task<ActionResult<RentalRequestResponseDto>> CreateRentalRequest(
            [FromBody] CreateRentalRequestDto dto)
        {
            if (dto.ReturnDate.Date <= dto.PickupDate.Date)
            {
                return BadRequest(new { message = "Return date must be after pick-up date." });
            }

            if (dto.PickupDate.Date < DateTime.UtcNow.Date)
                return BadRequest(new { message = "Pick-up date cannot be in the past." });

            var customer = await GetCurrentCustomerAsync();
            if (customer == null)
                return Forbid();

            if (customer.LicenseExp.Date < dto.ReturnDate.Date)
                return BadRequest(new { message = "Your license must be valid until the return date." });

            var car = await _context.Cars
                .Include(c => c.Branch)
                .FirstOrDefaultAsync(c => c.Id == dto.CarId);

            if (car == null)
            {
                return NotFound(new { message = "Car not found." });
            }

            if (car.Status == Status.Maintenance)
            {
                return BadRequest(new { message = "This car is currently in maintenance." });
            }

            if (dto.BranchId.HasValue && dto.BranchId.Value != car.BranchId)
            {
                return BadRequest(new { message = "Branch cannot be changed from the car's assigned branch." });
            }

            // The overlap check and the insert must run as one step per car,
            // or simultaneous requests all pass the check. Returning early rolls back.
            await using var transaction = await _context.Database.BeginTransactionAsync();
            await LockCarForBookingAsync(car.Id);

            var isAvailable = await _rentalRulesService.IsCarAvailableForRangeAsync(
                car.Id,
                dto.PickupDate,
                dto.ReturnDate);

            if (!isAvailable)
            {
                return Conflict(new { message = "This car is already booked for the selected dates." });
            }

            var branch = car.Branch ?? await _context.Branches.FirstOrDefaultAsync(b => b.Id == car.BranchId);
            if (branch == null)
            {
                return BadRequest(new { message = "Assigned branch for this car was not found." });
            }

            var totalAmount = _rentalRulesService.CalculateTotalAmount(
                car.DailyRate,
                dto.PickupDate,
                dto.ReturnDate);

            var rental = new Rental
            {
                CarId = car.Id,
                CustomerId = customer.Id,              
                BranchId = car.BranchId,
                StartDate = dto.PickupDate.Date,
                EndDate = dto.ReturnDate.Date,
                TotalAmount = totalAmount,
                PaidAmount = totalAmount,
                RefundedAmount = 0m,
                RentalStatus = RentalStatus.Pending
            };
            _context.Rentals.Add(rental);
            await _context.SaveChangesAsync();
            await transaction.CommitAsync();

            rental.Car = car;
            rental.Branch = branch;

            return CreatedAtAction(
                nameof(GetRentalRequestById),
                new { id = rental.Id },
                rental.ToRequestResponseDto(_rentalRulesService));
        }

        // SQL Server application lock, released when the current transaction ends.
        private Task LockCarForBookingAsync(int carId)
        {
            var resource = $"booking-car-{carId}";
            return _context.Database.ExecuteSqlInterpolatedAsync($@"
                DECLARE @result int;
                EXEC @result = sp_getapplock @Resource = {resource}, @LockMode = 'Exclusive',
                    @LockOwner = 'Transaction', @LockTimeout = 10000;
                IF @result < 0 THROW 50000, 'Could not lock the car for booking.', 1;");
        }

        //Get /api/Rental/{id}
        [HttpGet("{id:int}")]
        public async Task<ActionResult<RentalRequestResponseDto>> GetRentalRequestById(int id)
        {
            var customer = await GetCurrentCustomerAsync();
            if (customer == null)
                return Forbid();

            var rental = await _context.Rentals
                .AsNoTracking()
                .Include(r => r.Car)
                .Include(r => r.Branch)
                .FirstOrDefaultAsync(r => r.Id == id && r.CustomerId == customer.Id);

            if (rental == null)
                return NotFound();

            return Ok(rental.ToRequestResponseDto(_rentalRulesService));
        }

        private async Task<Customer?> GetCurrentCustomerAsync()
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrWhiteSpace(userId))
                return null;

            return await _context.Customers
                .AsNoTracking()
                .FirstOrDefaultAsync(c => c.UserId == userId);
        }

        // GET /api/Rental/myrentals
        [HttpGet("myrentals")]
        public async Task<ActionResult<IReadOnlyList<RentalRequestResponseDto>>> ListMyRentals()
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (userId == null)
                return Unauthorized();

            var rentals = await _rentalService.ListMyRentalsAsync(userId);
            return Ok(rentals);
        }

        // PUT /api/Rental/refuserental/{id}
        [HttpPut("refuserental/{id:int}")]
        public async Task<ActionResult<RentalRequestResponseDto>> RefuseRental(int id)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (userId == null)
                return Unauthorized();

            var result = await _rentalService.RefuseRentalAsync(userId, id);

            if (result.ErrorType == ServiceErrorType.NotFound)
                return NotFound(new { message = result.Message });

            if (!result.Succeeded)
                return Conflict(new { message = result.Message });

            return Ok(result.Data);
        }
    }
}