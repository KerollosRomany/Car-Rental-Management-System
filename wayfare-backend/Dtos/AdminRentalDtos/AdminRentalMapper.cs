using System;
using System.Linq;
using wayfare_backend.Dtos.AdminRentalDtos;
using wayfare_backend.Models;
using wayfare_backend.Services;

namespace wayfare_backend.Mappers
{
    public class AdminRentalMapper
    {
        private readonly IRentalRulesService _rentalRules;

        public AdminRentalMapper(IRentalRulesService rentalRules)
        {
            _rentalRules = rentalRules;
        }

        public AdminRentalDto MapToDto(Rental r)
        {
            var days = _rentalRules.CalculateRentalDays(r.StartDate, r.EndDate);
            var mainImg = r.Car.Images?
                .OrderByDescending(i => i.IsMainImage)
                .ThenBy(i => i.DisplayOrder)
                .Select(i => i.ImageUrl)
                .FirstOrDefault();

            return new AdminRentalDto
            {
                Id = r.Id,
                Reference = $"R-{r.Id}",
                Status = r.RentalStatus.ToString().ToLowerInvariant(),
                CreatedAt = r.CreatedAtDate,
                StartDate = r.StartDate,
                EndDate = r.EndDate,
                Days = days,
                TotalAmount = r.TotalAmount,
                PaidAmount = r.PaidAmount,
                RefundedAmount = r.RefundedAmount,
                PickupLocation = r.Branch.Name.ToString(),
                RejectionReason = r.RejectionReason,
                Car = new RentedCarDto
                {
                    Id = r.Car.Id,
                    Brand = r.Car.Brand,
                    Model = r.Car.Model,
                    Year = r.Car.Year,
                    Category = r.Car.CarType.ToString(),
                    Transmission = r.Car.Transmission.ToString(),
                    PlateNumber = r.Car.PlateNumber,
                    DailyRate = r.Car.DailyRate,
                    ImageUrl = mainImg
                },
                Customer = new RentingCustomerDto
                {
                    Id = r.Customer.Id,
                    Name = r.Customer.User.FullName,
                    Email = r.Customer.User.Email ?? string.Empty,
                    Phone = r.Customer.User.PhoneNumber ?? string.Empty,
                    LicenseExpiry = r.Customer.LicenseExp,
                    LicenseVerified = string.Equals(
                        r.Customer.LicenseState.ToString(),
                        "verified",
                        StringComparison.OrdinalIgnoreCase),
                    LicensePhoto = r.Customer.LicenseImageUrl
                }
            };
        }
    }
}