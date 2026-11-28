using Microsoft.EntityFrameworkCore;
using wayfare_backend.Dtos.AdminCustomerDtos;
using wayfare_backend.Enums.RentalEnums;
using wayfare_backend.Enums.UserEnums;
using wayfare_backend.Models;
using wayfare_backend.Repositories.Interfaces;

namespace wayfare_backend.Repositories
{
    public class AdminCustomerRepository : IAdminCustomerRepository
    {
        private readonly AppDbContext _context;

        public AdminCustomerRepository(AppDbContext context)
        {
            _context = context;
        }

        public async Task<IEnumerable<AdminCustomerListDto>> GetCustomersAsync()
        {
            var validStatuses = new[]
            {
                RentalStatus.Approved,
                RentalStatus.Active,
                RentalStatus.Completed
            };

            var raw = await _context.Customers
                .AsNoTracking()
                .Select(c => new
                {
                    c.Id,
                    Name = c.User.FullName,
                    Email = c.User.Email ?? "",
                    Phone = c.User.PhoneNumber ?? "",
                    c.LicenseExp,
                    IsVerified = c.LicenseState == UserLicense.Verified,
                    LicensePhoto = c.LicenseImageUrl,
                    Joined = c.JoinedAtDate,
                    RentalCount = c.Rentals.Count(r => validStatuses.Contains(r.RentalStatus))
                })
                .ToListAsync();

            return raw.Select(c => new AdminCustomerListDto(
                c.Id,
                c.Name,
                c.Email,
                c.Phone,
                c.LicenseExp == default ? null : c.LicenseExp.ToString("yyyy-MM-dd"),
                c.IsVerified,
                string.IsNullOrWhiteSpace(c.LicensePhoto) ? null : c.LicensePhoto,
                c.Joined.ToString("yyyy-MM-dd"),
                c.RentalCount
            ));
        }

        public async Task<AdminCustomerDetailsDto?> GetCustomerDetailsByIdAsync(int id)
        {
            var customer = await _context.Customers
                .AsNoTracking()
                .Where(c => c.Id == id)
                .Select(c => new
                {
                    c.Id,
                    Name = c.User.FullName,
                    Email = c.User.Email ?? "",
                    Phone = c.User.PhoneNumber ?? "",
                    c.LicenseExp,
                    IsVerified = c.LicenseState == UserLicense.Verified,
                    LicensePhoto = c.LicenseImageUrl,
                    Joined = c.JoinedAtDate,
                    Rentals = c.Rentals
                        .OrderByDescending(r => r.StartDate)
                        .Select(r => new
                        {
                            r.Id,
                            r.StartDate,
                            r.EndDate,
                            r.TotalAmount,
                            r.RentalStatus,
                            CarBrand = r.Car.Brand,
                            CarModel = r.Car.Model,
                            CarImages = r.Car.Images
                                .OrderByDescending(img => img.IsMainImage)
                                .ThenBy(img => img.DisplayOrder)
                                .Select(img => img.ImageUrl)
                                .ToList()
                        })
                        .ToList()
                })
                .FirstOrDefaultAsync();

            if (customer == null) return null;

            return new AdminCustomerDetailsDto(
                customer.Id,
                customer.Name,
                customer.Email,
                customer.Phone,
                customer.LicenseExp == default ? null : customer.LicenseExp.ToString("yyyy-MM-dd"),
                customer.IsVerified,
                string.IsNullOrWhiteSpace(customer.LicensePhoto) ? null : customer.LicensePhoto,
                customer.Joined.ToString("yyyy-MM-dd"),
                customer.Rentals.Select(r => new CustomerRentalHistoryDto(
                    $"R-{r.Id}",
                    r.StartDate.ToString("yyyy-MM-dd"),
                    r.EndDate.ToString("yyyy-MM-dd"),
                    r.TotalAmount,
                    r.RentalStatus.ToString().ToLower(),
                    new CustomerRentalCarDto(
                        r.CarBrand,
                        r.CarModel,
                        r.CarImages
                    )
                )).ToList()
            );
        }
        public async Task<bool> SetLicenseVerifiedAsync(int id, bool verified)
        {
            var customer = await _context.Customers.FirstOrDefaultAsync(c => c.Id == id);
            if (customer == null) return false;

            if (verified)
            {
                customer.LicenseState = UserLicense.Verified;
            }
            else
            {
                customer.LicenseState = customer.LicenseExp != default && customer.LicenseExp.Date < DateTime.UtcNow.Date
                    ? UserLicense.Expired
                    : UserLicense.Pending;
            }

            await _context.SaveChangesAsync();
            return true;
        }
    }
}