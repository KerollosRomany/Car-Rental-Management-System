using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace wayfare_backend.Dtos.AdminRentalDtos
{
    public class AdminRentalDto
    {
        public int Id { get; set; }
        public string Reference { get; set; } = string.Empty;
        public string Status { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; }
        public DateTime StartDate { get; set; }
        public DateTime EndDate { get; set; }
        public int Days { get; set; }
        public decimal TotalAmount { get; set; }
        public decimal PaidAmount { get; set; }
        public decimal RefundedAmount { get; set; }
        public string PickupLocation { get; set; } = string.Empty;
        public string? RejectionReason { get; set; }
        public string? ReturnNotes { get; set; }
        public RentedCarDto Car { get; set; } = null!;
        public RentingCustomerDto Customer { get; set; } = null!;
    }
}