using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace wayfare_backend.Dtos.AdminRentalDtos
{
    public class RentingCustomerDto
    {
        public int Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string Phone { get; set; } = string.Empty;
        public DateTime? LicenseExpiry { get; set; }
        public bool LicenseVerified { get; set; }
        public string? LicensePhoto { get; set; }
    }
}