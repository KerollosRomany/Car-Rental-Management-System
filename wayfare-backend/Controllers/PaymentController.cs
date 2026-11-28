using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using wayfare_backend.Repositories.Interfaces;

namespace wayfare_backend.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Roles = "Admin")]
    public class PaymentController : ControllerBase
    {
        private readonly IPaymentRepository _paymentRepo;
        public PaymentController(IPaymentRepository paymentRepo)
        {
            _paymentRepo = paymentRepo;
        }

        [HttpGet("payments")] // GET /api/Payment/payments
        public async Task<IActionResult> GetPaymentsListAsync()
        {
            var paymentList = await _paymentRepo.GetPaymentListAsync();
            return Ok(paymentList);
        }
    }
}