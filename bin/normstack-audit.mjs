#!/usr/bin/env node
/**
 * NormStack CI/CD Compliance Gate CLI (Zero External Dependencies)
 * Usage:
 *   npx github:GabrielSDG/normstack-cli --url https://example.com --min-score 85 --fail-on critical
 */

function parseArgs(argv) {
  const args = {
    url: '',
    apiUrl: process.env.NORMSTACK_API_URL || 'https://normstack.io',
    apiKey: process.env.NORMSTACK_API_KEY || '',
    minScore: 80,
    failOn: 'critical', // critical | high | none
    json: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    const v = argv[i + 1];
    if (k === '--url' && v) { args.url = v; i++; }
    else if (k === '--api-url' && v) { args.apiUrl = v.replace(/\/+$/, ''); i++; }
    else if (k === '--api-key' && v) { args.apiKey = v; i++; }
    else if (k === '--min-score' && v) { args.minScore = Number(v); i++; }
    else if (k === '--fail-on' && v) { args.failOn = v.toLowerCase(); i++; }
    else if (k === '--json') { args.json = true; }
    else if (!k.startsWith('--') && !args.url) { args.url = k; }
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.url) {
    console.error('Usage: node cli/normstack-audit.mjs --url <https://site.com> [--api-url <host>] [--min-score 80] [--fail-on critical|high|none]');
    process.exit(2);
  }

  const headers = { 'Content-Type': 'application/json' };
  if (args.apiKey) headers['X-API-Key'] = args.apiKey;

  const res = await fetch(`${args.apiUrl}/api/v1/scan`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ url: args.url }),
  });

  const data = await res.json();
  if (!res.ok) {
    console.error(`NormStack Audit Error: ${data.error || res.statusText}`);
    process.exit(2);
  }

  const r = data.report;
  if (args.json) {
    console.log(JSON.stringify(data, null, 2));
  } else {
    console.log(`\n🛡️  NormStack 4-Pillar Compliance Audit — ${r.domain}`);
    console.log(`   Overall Score: ${r.overallScore}/100 (Grade ${r.grade}) | Exposure: ${r.riskExposureLevel}`);
    console.log(`   Accessibility (WCAG/EAA): ${r.pillars.a11y.score}/100`);
    console.log(`   EU AI Act Art. 50:        ${r.pillars.ai.score}/100`);
    console.log(`   Privacy & Trackers:       ${r.pillars.privacy.score}/100`);
    console.log(`   Security Posture:         ${r.pillars.security.score}/100`);
    console.log(`   Findings: ${r.summaryCounts.critical} Critical, ${r.summaryCounts.high} High, ${r.summaryCounts.medium} Medium, ${r.summaryCounts.low} Low`);
    console.log(`   Full Report: ${data.reportUrl}\n`);
    for (const f of r.findings.slice(0, 8)) {
      console.log(`   [${f.severity.toUpperCase()}] (${f.pillar}) ${f.title}`);
      console.log(`      Citation: ${f.regulation}`);
      console.log(`      Fix:      ${f.remediation}`);
    }
  }

  let failed = false;
  if (r.overallScore < args.minScore) {
    console.error(`\n❌ Gate failed: score ${r.overallScore} is below --min-score ${args.minScore}`);
    failed = true;
  }
  if (args.failOn === 'critical' && r.summaryCounts.critical > 0) {
    console.error(`❌ Gate failed: ${r.summaryCounts.critical} critical compliance violation(s) found.`);
    failed = true;
  }
  if (args.failOn === 'high' && (r.summaryCounts.critical > 0 || r.summaryCounts.high > 0)) {
    console.error(`❌ Gate failed: ${r.summaryCounts.critical} critical and ${r.summaryCounts.high} high violation(s) found.`);
    failed = true;
  }

  if (failed) process.exit(1);
  console.log('\n✅ Compliance gate passed.');
}

main().catch((err) => {
  console.error('Fatal error:', err.message);
  process.exit(2);
});
