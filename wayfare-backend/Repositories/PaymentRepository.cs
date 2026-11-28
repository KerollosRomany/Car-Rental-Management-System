using Microsoft.EntityFrameworkCore;
using wayfare_backend.Models;
using wayfare_backend.Repositories.Interfaces;

namespace wayfare_backend.Repositories
{
    public class PaymentRepository : IPaymentRepository
    {
        private readonly AppDbContext _context;
        public PaymentRepository(AppDbContext context)
        {
            _context = context;
        }

        public async Task<object> GetPaymentListAsync()
        {
            var rentals = await _context.Rentals
                .AsNoTracking()
                .Where(r => r.PaidAmount > 0)
                .OrderByDescending(r => r.CreatedAtDate)
                .Select(r => new
                {
                    r.Id,
                    RentalStatus = r.RentalStatus,
                    CreatedAtDate = r.CreatedAtDate,
                    PaidAmount = r.PaidAmount,
                    RefundedAmount = r.RefundedAmount,
                    CustomerName = r.Customer.User.FullName,
                    CustomerEmail = r.Customer.User.Email,
                    CarBrand = r.Car.Brand,
                    CarModel = r.Car.Model,
                    CarPlate = r.Car.PlateNumber
                })
                .ToListAsync();

            return rentals.Select(r => new
            {
                rentalId = $"R-{r.Id}",
                rentalStatus = r.RentalStatus.ToString().ToLower(),
                paidAt = r.CreatedAtDate.ToString("yyyy-MM-dd"),
                paid = r.PaidAmount,
                refunded = r.RefundedAmount,
                kept = Math.Round(r.PaidAmount - r.RefundedAmount, 2),
                status = r.RefundedAmount <= 0
                    ? "paid"
                    : (r.RefundedAmount >= r.PaidAmount ? "refunded" : "partial"),
                customer = new
                {
                    name = r.CustomerName,
                    email = r.CustomerEmail
                },
                car = new
                {
                    brand = r.CarBrand,
                    model = r.CarModel,
                    plate = r.CarPlate
                }
            });
        }
    }
}