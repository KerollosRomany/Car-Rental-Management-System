using wayfare_backend.Dtos.AdminCustomerDtos;

namespace wayfare_backend.Repositories.Interfaces
{
    public interface IAdminCustomerRepository
    {
        Task<IEnumerable<AdminCustomerListDto>> GetCustomersAsync();
        Task<AdminCustomerDetailsDto?> GetCustomerDetailsByIdAsync(int id);
        Task<bool> SetLicenseVerifiedAsync(int id, bool verified);
    }
}