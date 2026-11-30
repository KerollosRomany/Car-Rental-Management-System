using wayfare_backend.DTOs.Rentals;

namespace wayfare_backend.Services
{
    public interface ICustomerRentalService
    {
        Task<IReadOnlyList<RentalRequestResponseDto>> ListMyRentalsAsync(string userId);
        Task<ServiceResult<RentalRequestResponseDto>> RefuseRentalAsync(string userId, int rentalId);
    }
}