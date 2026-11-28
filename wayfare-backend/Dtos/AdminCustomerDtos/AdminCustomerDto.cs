namespace wayfare_backend.Dtos.AdminCustomerDtos
{
    public record AdminCustomerListDto(
        int Id,
        string Name,
        string Email,
        string Phone,
        string? LicenseExpiry,
        bool LicenseVerified,
        string? LicensePhoto,
        string Joined,
        int RentalCount
    );

    public record CustomerRentalCarDto(
        string Brand,
        string Model,
        List<string> Images
    );

    public record CustomerRentalHistoryDto(
        string Id,
        string PickupDate,
        string ReturnDate,
        decimal Total,
        string Status,
        CustomerRentalCarDto Car
    );
    public record VerifyLicenseDto(bool Verified);

    public record AdminCustomerDetailsDto(
        int Id,
        string Name,
        string Email,
        string Phone,
        string? LicenseExpiry,
        bool LicenseVerified,
        string? LicensePhoto,
        string Joined,
        List<CustomerRentalHistoryDto> Rentals
    );
}