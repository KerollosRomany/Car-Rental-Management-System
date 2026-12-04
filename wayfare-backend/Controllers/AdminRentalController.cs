using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using wayfare_backend.Dtos.AdminRentalDtos;
using wayfare_backend.DTOs;
using wayfare_backend.Services.Interfaces;

namespace wayfare_backend.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Roles = "Admin")]
    public class AdminRentalController : ControllerBase
    {
        private readonly IAdminRentalService _adminRentalService;

        public AdminRentalController(IAdminRentalService adminRentalService)
        {
            _adminRentalService = adminRentalService;
        }
        // GET /api/AdminRental?status=pending
        [HttpGet]
        public async Task<ActionResult<List<AdminRentalDto>>> GetAll([FromQuery] string? status = null)
        {
            return Ok(await _adminRentalService.GetAllRentalsAsync(status));
        }
        // PUT /api/AdminRental/approve/5
        [HttpPut("approve/{id:int}")]
        public async Task<ActionResult<AdminRentalDto>> Approve(int id)
        {
            try
            {
                return Ok(await _adminRentalService.ApproveRentalAsync(id));
            }
            catch (KeyNotFoundException ex) { return NotFound(new { message = ex.Message }); }
            catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
        }

        // PUT /api/AdminRental/reject/5
        [HttpPut("reject/{id:int}")]
        public async Task<ActionResult<AdminRentalDto>> Reject(int id, [FromBody] RejectRentalDto dto)
        {
            try
            {
                return Ok(await _adminRentalService.RejectRentalAsync(id, dto.RejectNote));
            }
            catch (KeyNotFoundException ex) { return NotFound(new { message = ex.Message }); }
            catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
        }

        // PUT /api/AdminRental/handoverkeys/5
        [HttpPut("handoverkeys/{id:int}")]
        public async Task<ActionResult<AdminRentalDto>> HandOverKeys(int id)
        {
            try
            {
                return Ok(await _adminRentalService.HandOverKeysAsync(id));
            }
            catch (KeyNotFoundException ex) { return NotFound(new { message = ex.Message }); }
            catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
        }

        // Put /api/AdminRental/return/5
        [HttpPut("return/{id:int}")]
        public async Task<ActionResult<AdminRentalDto>> RecordReturn(int id)
        {
            try
            {
                return Ok(await _adminRentalService.RecordReturnAsync(id));
            }
            catch (KeyNotFoundException ex) { return NotFound(new { message = ex.Message }); }
            catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
        }
    }
}