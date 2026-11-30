using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ReactASPNetCoreDauthau.Server.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class TenderAuditLogsController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public TenderAuditLogsController(ApplicationDbContext context)
        {
            _context = context;
        }

        // ========================================================================
        // GET: api/TenderAuditLogs/package/{packageId}
        // Xem lịch sử thao tác của 1 gói con
        // ========================================================================
        [HttpGet("package/{packageId}")]
        public async Task<IActionResult> GetByPackage(int packageId)
        {
            var logs = await _context.TenderAuditLogs
                .Where(l => l.PackageID == packageId)
                .Include(l => l.Performer)
                .OrderByDescending(l => l.PerformedAt)
                .Select(l => new
                {
                    l.LogID,
                    l.Action,
                    l.Description,
                    l.OldValue,
                    l.NewValue,
                    PerformerName = l.Performer != null ? l.Performer.FullName : "Hệ thống",
                    l.PerformedAt,
                    l.IPAddress
                })
                .ToListAsync();

            return Ok(logs);
        }

        // ========================================================================
        // GET: api/TenderAuditLogs/tender/{tenderId}
        // Xem lịch sử thao tác của cả gói chính
        // ========================================================================
        [HttpGet("tender/{tenderId}")]
        public async Task<IActionResult> GetByTender(int tenderId)
        {
            var logs = await _context.TenderAuditLogs
                .Where(l => l.TenderID == tenderId)
                .Include(l => l.Performer)
                .Include(l => l.Package)
                .OrderByDescending(l => l.PerformedAt)
                .Select(l => new
                {
                    l.LogID,
                    l.Action,
                    l.Description,
                    PackageName = l.Package != null ? l.Package.PackageName : "Gói chính",
                    PerformerName = l.Performer != null ? l.Performer.FullName : "Hệ thống",
                    l.PerformedAt,
                    l.IPAddress
                })
                .Take(100)
                .ToListAsync();

            return Ok(logs);
        }
    }
}