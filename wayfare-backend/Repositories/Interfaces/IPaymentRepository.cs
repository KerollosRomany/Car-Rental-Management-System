using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using wayfare_backend.Models;

namespace wayfare_backend.Repositories.Interfaces
{
    public interface IPaymentRepository
    {
        public Task<object> GetPaymentListAsync();
    }
}