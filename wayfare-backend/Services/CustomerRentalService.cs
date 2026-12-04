using Microsoft.EntityFrameworkCore;
using wayfare_backend.DTOs.Rentals;
using wayfare_backend.Enums.RentalEnums;

namespace wayfare_backend.Services
{
    public class CustomerRentalService : ICustomerRentalService
    {
        private readonly AppDbContext _context;
        private readonly IRentalRulesService _rentalRulesService;

        public CustomerRentalService(AppDbContext context, IRentalRulesService rentalRulesService)
        {
            _context = context;
            _rentalRulesService = rentalRulesService;
        }

        public async Task<IReadOnlyList<RentalRequestResponseDto>> ListMyRentalsAsync(string userId)
        {
            var rentals = await _context.Rentals
                .AsNoTracking()
                .Include(r => r.Car)
                .Include(r => r.Branch)
                .Where(r => r.Customer.UserId == userId)
                .OrderByDescending(r => r.CreatedAtDate)
                .ToListAsync();

            return rentals
                .Select(r => r.ToRequestResponseDto(_rentalRulesService))
                .ToList();
        }

        public async Task<ServiceResult<RentalRequestResponseDto>> RefuseRentalAsync(string userId, int rentalId)
        {
            var rental = await _context.Rentals
                .Include(r => r.Car)
                .Include(r => r.Branch)
                .FirstOrDefaultAsync(r => r.Id == rentalId && r.Customer.UserId == userId);

            if (rental == null)
                return ServiceResult<RentalRequestResponseDto>.NotFound("Rental not found.");
                
            if (rental.RentalStatus != RentalStatus.Pending &&
                rental.RentalStatus != RentalStatus.Approved)
                return ServiceResult<RentalRequestResponseDto>.Conflict("Only a pending or approved booking can be cancelled.");

            // Pending  -> Cancelled, full refund
            // Approved -> Refused, 10% kept and 90% refunded
            var refund = _rentalRulesService.CalculateRefund(rental, isCustomerCancellation: true);

            rental.RentalStatus = refund.ResultingStatus;
            rental.RefundedAmount = refund.RefundAmount;

            await _context.SaveChangesAsync();

            return ServiceResult<RentalRequestResponseDto>.Success(
                rental.ToRequestResponseDto(_rentalRulesService));
        }
    }
}