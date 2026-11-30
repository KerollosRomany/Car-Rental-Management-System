using System.Collections.Generic;
using System.Threading.Tasks;
using wayfare_backend.Dtos.AdminRentalDtos;
using wayfare_backend.DTOs;

namespace wayfare_backend.Services.Interfaces
{
    public interface IAdminRentalService
    {
        Task<List<AdminRentalDto>> GetAllRentalsAsync(string? status = null);
        Task<AdminRentalDto> ApproveRentalAsync(int id);
        Task<AdminRentalDto> RejectRentalAsync(int id, string reason);
        Task<AdminRentalDto> HandOverKeysAsync(int id);
        Task<AdminRentalDto> RecordReturnAsync(int id);
    }
}