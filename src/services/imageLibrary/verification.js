export function summarizeLibraryVerification(report, catalogueHasIssues) {
  const counts = report.counts || {};
  const valid = (counts.valid || 0) + (counts['valid-duplicate-content'] || 0);
  const duplicateContent = counts['valid-duplicate-content'] || 0;
  const issueEntries = Object.entries(counts).filter(([status]) =>
    !['valid', 'valid-duplicate-content'].includes(status)
  );
  const issueCount = issueEntries.reduce((total, [, count]) => total + count, 0);
  const issueSummary = issueEntries.map(([status, count]) => `${status}: ${count}`).join(', ');
  const duplicateNote = duplicateContent ? `; ${duplicateContent} duplicate-content match(es) to review` : '';
  const fileIssueEntries = (report.results || [])
    .filter((item) => !['valid', 'valid-duplicate-content'].includes(item.status))
    .map((item) => ({
      source: 'Library file',
      status: item.status,
      name: item.filename || item.id || 'Unknown asset',
      details: item.expectedBytes !== undefined
        ? `Expected ${item.expectedBytes} bytes; found ${item.actualBytes} bytes.`
        : item.id ? `Asset ID: ${item.id}` : 'The library could not validate this entry.',
    }));

  return {
    valid,
    issueCount,
    issueSummary,
    duplicateNote,
    fileIssueEntries,
    health: issueCount || catalogueHasIssues ? 'error' : 'ok',
  };
}
