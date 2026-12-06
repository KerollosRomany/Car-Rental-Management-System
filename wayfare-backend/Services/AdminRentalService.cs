using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using wayfare_backend.Dtos.AdminRentalDtos;
using wayfare_backend.Enums.CarEnums;
using wayfare_backend.Enums.RentalEnums;
using wayfare_backend.Enums.UserEnums;
using wayfare_backend.Mappers;
using wayfare_backend.Models;
using wayfare_backend.Services.Interfaces;

namespace wayfare_backend.Services
{
    public class AdminRentalService : IAdminRentalService
    {
        private readonly AppDbContext _context;
        private readonly IRentalRulesService _rentalRules;
        private readonly AdminRentalMapper _mapper;

        public AdminRentalService(
            AppDbContext context,
            IRentalRulesService rentalRules,
            AdminRentalMapper mapper)
        {
            _context = context;
            _rentalRules = rentalRules;
            _mapper = mapper;
        }

        public async Task<List<AdminRentalDto>> GetAllRentalsAsync(string? status = null)
        {
            var query = _context.Rentals
                .AsNoTracking()
                .Include(r => r.Car)
                    .ThenInclude(c => c.Images)
                .Include(r => r.Customer)
                    .ThenInclude(r => r.User)
                .Include(r => r.Branch)
                .AsQueryable();

            if (!string.IsNullOrWhiteSpace(status) &&
                Enum.TryParse<RentalStatus>(status, ignoreCase: true, out var parsedStatus))
            {
                query = query.Where(r => r.RentalStatus == parsedStatus);
            }

            var rentals = await query
                .OrderByDescending(r => r.CreatedAtDate)
                .ToListAsync();

            return rentals.Select(_mapper.MapToDto).ToList();
        }

        public async Task<AdminRentalDto> ApproveRentalAsync(int id)
        {
            var rental = await GetRentalEntityOrThrowAsync(id);

            if (rental.RentalStatus != RentalStatus.Pending)
                throw new InvalidOperationException("Only pending rental requests can be approved.");

            bool isAvailable = await _rentalRules.IsCarAvailableForRangeAsync(
                rental.CarId,
                rental.StartDate,
                rental.EndDate,
                excludeRentalId: rental.Id);

            if (!isAvailable)
                throw new InvalidOperationException("This car is unavailable or already booked for overlapping dates.");

            rental.RentalStatus = RentalStatus.Approved;
            await _context.SaveChangesAsync();

            return _mapper.MapToDto(rental);
        }

        public async Task<AdminRentalDto> RejectRentalAsync(int id, string reason)
        {
            var rental = await GetRentalEntityOrThrowAsync(id);

            if (rental.RentalStatus != RentalStatus.Pending)
                throw new InvalidOperationException("Only pending rental requests can be rejected.");

            var refundResult = _rentalRules.CalculateRefund(rental, isCustomerCancellation: false);

            rental.RentalStatus = RentalStatus.Rejected;
            rental.RejectionReason = string.IsNullOrWhiteSpace(reason) ? string.Empty : reason.Trim();
            rental.RefundedAmount = refundResult.RefundAmount;

            await _context.SaveChangesAsync();
            return _mapper.MapToDto(rental);
        }
        public async Task<AdminRentalDto> HandOverKeysAsync(int id)
        {
            var rental = await GetRentalEntityOrThrowAsync(id);

            if (rental.RentalStatus != RentalStatus.Approved)
                throw new InvalidOperationException("Keys can only be handed over for approved rentals.");

            if (rental.Car.Status == Status.Maintenance)
                throw new InvalidOperationException("Cannot hand over keys while the car is in maintenance.");
            if(rental.StartDate > DateTime.UtcNow)
                throw new InvalidOperationException("Can't hand over keys before the start date of the requested rental.");
            if (rental.Customer.LicenseState != UserLicense.Verified)
                throw new InvalidOperationException("Verify the customer's driving license before handing over the keys.");
            if (rental.Customer.LicenseExp.Date < rental.EndDate.Date)
                throw new InvalidOperationException("The customer's driving license expires before the return date.");

            rental.RentalStatus = RentalStatus.Active;
            rental.StartDate = DateTime.UtcNow;
            rental.Car.Status = Status.Rented;

            await _context.SaveChangesAsync();
            return _mapper.MapToDto(rental);
        }

        public async Task<AdminRentalDto> RecordReturnAsync(int id)
        {
            var rental = await GetRentalEntityOrThrowAsync(id);

            if (rental.RentalStatus != RentalStatus.Active)
                throw new InvalidOperationException("Only active rentals can be marked as returned.");

            rental.RentalStatus = RentalStatus.Completed;
            if (rental.Car != null)
                rental.Car.Status = Status.Available;

            await _context.SaveChangesAsync();
            return _mapper.MapToDto(rental);
        }

        private async Task<Rental> GetRentalEntityOrThrowAsync(int id)
        {
            var rental = await _context.Rentals
                .Include(r => r.Car)
                    .ThenInclude(c => c.Images)
                .Include(r => r.Customer)
                    .ThenInclude(c => c.User)
                .Include(r => r.Branch)
                .FirstOrDefaultAsync(r => r.Id == id);

            if (rental == null)
                throw new KeyNotFoundException($"Rental {id} was not found.");

            return rental;
        }
    }
}