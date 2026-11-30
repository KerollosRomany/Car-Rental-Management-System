/* ==========================================================================
   Runtime state shell (replaces mock fixtures)
   Holds today's date, shared helpers, static categories, and empty containers
   populated at runtime by Api.boot() and page API calls.
   ========================================================================== */
(function () {
  "use strict";

  const TODAY = new Date();
  TODAY.setHours(0, 0, 0, 0);

  const iso = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  const day = (offset) => {
    const d = new Date(TODAY);
    d.setDate(d.getDate() + offset);
    return iso(d);
  };

  window.DB = {
    today: iso(TODAY),
    signedIn: false,
    staff: { id: "", name: "Staff", email: "", phone: "", role: "Admin" },
    me: { id: "", name: "", email: "", phone: "", licenseExpiry: null, licenseVerified: false, licensePhoto: "", joined: "" },
    locations: [],
    categories: ["Economy", "SUV", "Luxury", "Van"],
    cars: [],
    customers: [],
    rentals: [],
    monthly: [],
    helpers: { iso, day },
  };
})();