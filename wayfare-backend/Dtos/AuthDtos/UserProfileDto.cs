using System;
using System.ComponentModel.DataAnnotations;

namespace wayfare_backend.Dtos.AuthDtos
{
    public class UserProfileDto
    {
        public string CustomerId { get; set; } = string.Empty;
        public string FullName { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        [Required(ErrorMessage = "Phone number is required.")]
        [RegularExpression(@"^[0-9+-]{8,16}$", ErrorMessage = "Phone number must be 8-16 characters and contain only digits (0-9), '+', and '-'.")]
        public string Phone { get; set; } = string.Empty;
        public DateTime JoinedAt { get; set; }
        public int RentalsTaken { get; set; }
        public DateTime? LicenseExpiry { get; set; } 
        public string LicenseState { get; set; } = string.Empty; 
        public string? LicenseImageUrl { get; set; }
    }
}