using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using wayfare_backend.Dtos.AdminCustomerDtos;
using wayfare_backend.Repositories.Interfaces;

namespace wayfare_backend.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Roles = "Admin")]
    public class AdminCustomerController : ControllerBase
    {
        private readonly IAdminCustomerRepository _customerRepo;

        public AdminCustomerController(IAdminCustomerRepository customerRepo)
        {
            _customerRepo = customerRepo;
        }

        [HttpGet("customers")]
        public async Task<IActionResult> ListCustomersAsync()
        {
            var customers = await _customerRepo.GetCustomersAsync();
            return Ok(customers);
        }

        [HttpGet("customer/{id:int}")]
        public async Task<IActionResult> ListCustomerDetailsByIdAsync(int id)
        {
            var customer = await _customerRepo.GetCustomerDetailsByIdAsync(id);
            if (customer == null)
                return NotFound(new { message = "Customer not found." });

            return Ok(customer);
        }
        [HttpPut("customer/{id:int}/license")]
        public async Task<IActionResult> SetLicenseVerifiedAsync(int id, [FromBody] VerifyLicenseDto dto)
        {
            var updated = await _customerRepo.SetLicenseVerifiedAsync(id, dto.Verified);
            if (!updated)
                return NotFound(new { message = "Customer not found." });

            return Ok(new { verified = dto.Verified });
        }
    }
}