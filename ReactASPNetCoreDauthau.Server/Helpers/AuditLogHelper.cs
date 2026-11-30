using ReactASPNetCoreDauthau.Server.Models;

namespace ReactASPNetCoreDauthau.Server.Helpers
{
    /// <summary>
    /// Helper ghi log mọi thao tác quan trọng lên gói thầu / gói con.
    /// Giúp tra cứu lịch sử: ai làm gì, khi nào, thay đổi gì.
    /// </summary>
    public static class AuditLogHelper
    {
        public static async Task WriteLogAsync(
            ApplicationDbContext context,
            int? tenderId,
            int? packageId,
            string action,
            string? description,
            int? performedBy,
            string? oldValue = null,
            string? newValue = null,
            string? ipAddress = null)
        {
            var log = new TenderAuditLog
            {
                TenderID = tenderId,
                PackageID = packageId,
                Action = action,
                Description = description,
                OldValue = oldValue,
                NewValue = newValue,
                PerformedBy = performedBy,
                IPAddress = ipAddress,
                PerformedAt = DateTime.Now
            };

            context.TenderAuditLogs.Add(log);
            await context.SaveChangesAsync();
        }
    }
}