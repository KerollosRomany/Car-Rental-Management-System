using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace wayfare_backend.Dtos.AdminRentalDtos
{
    public class RentedCarDto
    {
        public int Id { get; set; }
        public string Brand { get; set; } = string.Empty;
        public string Model { get; set; } = string.Empty;
        public int Year { get; set; }
        public string Category { get; set; } = string.Empty;
        public string Transmission { get; set; } = string.Empty;
        public string PlateNumber { get; set; } = string.Empty;
        public decimal DailyRate { get; set; }
        public string? ImageUrl { get; set; } 
    }
}