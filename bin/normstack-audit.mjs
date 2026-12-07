#!/usr/bin/env node
/**
 * NormStack CI/CD Compliance Gate CLI v1.2.0 (Zero External Dependencies)
 * Usage:
 *   npx normstack-cli --url https://preview.example.com \
 *     [--baseline-url https://example.com] \
 *     [--markdown-out pr-comment.md] \
 *     [--min-score 85] [--fail-on critical|high|none] [--json]
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const PR_COMMENT_MARKER = '<!-- normstack-compliance-gate -->';

export function parseArgs(argv) {
  const args = {
    url: '',
    baselineUrl: '',
    markdownOut: '',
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
    else if (k === '--baseline-url' && v) { args.baselineUrl = v; i++; }
    else if (k === '--markdown-out' && v) { args.markdownOut = v; i++; }
    else if (k === '--api-url' && v) { args.apiUrl = v.replace(/\/+$/, ''); i++; }
    else if (k === '--api-key' && v) { args.apiKey = v; i++; }
    else if (k === '--min-score' && v) { args.minScore = Number(v); i++; }
    else if (k === '--fail-on' && v) { args.failOn = v.toLowerCase(); i++; }
    else if (k === '--json') { args.json = true; }
    else if (!k.startsWith('--') && !args.url) { args.url = k; }
  }
  return args;
}

export function sanitizeMdCell(text) {
  return String(text ?? '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/\|/g, '\\|')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .trim()
    .slice(0, 220);
}

export function computePrDelta(baselineReport, previewReport) {
  if (!baselineReport) return null;
  const baseMap = new Map((baselineReport.findings || []).map((f) => [f.ruleId, f]));
  const prevMap = new Map((previewReport.findings || []).map((f) => [f.ruleId, f]));

  const introducedFindings = (previewReport.findings || []).filter((f) => !baseMap.has(f.ruleId));
  const resolvedFindings = (baselineReport.findings || []).filter((f) => !prevMap.has(f.ruleId));

  const baseScripts = new Set(
    (baselineReport.thirdPartyInventory?.externalScripts || []).map((s) => s.url)
  );
  const addedScripts = (previewReport.thirdPartyInventory?.externalScripts || []).filter(
    (s) => !baseScripts.has(s.url)
  );

  return {
    baselineScore: baselineReport.overallScore,
    previewScore: previewReport.overallScore,
    scoreDelta: previewReport.overallScore - baselineReport.overallScore,
    pillarDeltas: {
      a11y: previewReport.pillars.a11y.score - baselineReport.pillars.a11y.score,
      ai: previewReport.pillars.ai.score - baselineReport.pillars.ai.score,
      privacy: previewReport.pillars.privacy.score - baselineReport.pillars.privacy.score,
      security: previewReport.pillars.security.score - baselineReport.pillars.security.score,
    },
    introducedFindings,
    resolvedFindings,
    addedScripts,
  };
}

function fmtDelta(n) {
  if (n > 0) return `+${n}`;
  return String(n);
}

export function renderPrCommentMarkdown(input) {
  const { report, reportUrl, apiUrl, delta, minScore, gatePassed, failureReasons } = input;
  const trustUrl = `${String(apiUrl || 'https://normstack.io').replace(/\/+$/, '')}/trust/${encodeURIComponent(report.domain)}`;
  const statusIcon = gatePassed ? '✅' : '❌';
  const statusText = gatePassed ? 'Passed' : 'Failed';

  const lines = [
    PR_COMMENT_MARKER,
    `## ${statusIcon} NormStack Compliance Gate — ${statusText}`,
    '',
    `- **Target:** \`${sanitizeMdCell(report.domain)}\` · **Overall Score:** **${report.overallScore}/100 (Grade ${sanitizeMdCell(report.grade)})**${
      delta ? ` (**${fmtDelta(delta.scoreDelta)} pts** vs. baseline ${delta.baselineScore}/100)` : ''
    }`,
    `- **Threshold:** \`--min-score ${minScore}\` · **Findings:** ${report.summaryCounts.critical} Critical · ${report.summaryCounts.high} High · ${report.summaryCounts.medium} Medium · ${report.summaryCounts.passed} Passed`,
    `- **Links:** [Full Remediation Report](${reportUrl}) · [Live Trust Center](${trustUrl})`,
    '',
    '| Pillar | Preview Score | Delta vs. Baseline | Frameworks |',
    '| :--- | :---: | :---: | :--- |',
    `| Accessibility | **${report.pillars.a11y.score}/100** (${sanitizeMdCell(report.pillars.a11y.grade)}) | ${delta ? fmtDelta(delta.pillarDeltas.a11y) : '—'} | WCAG 2.2 AA / EAA / ADA |`,
    `| EU AI Act | **${report.pillars.ai.score}/100** (${sanitizeMdCell(report.pillars.ai.grade)}) | ${delta ? fmtDelta(delta.pillarDeltas.ai) : '—'} | EU AI Act Art. 50 / TDM |`,
    `| Privacy & Cookies | **${report.pillars.privacy.score}/100** (${sanitizeMdCell(report.pillars.privacy.grade)}) | ${delta ? fmtDelta(delta.pillarDeltas.privacy) : '—'} | GDPR / LGPD / ePrivacy |`,
    `| Security Posture | **${report.pillars.security.score}/100** (${sanitizeMdCell(report.pillars.security.grade)}) | ${delta ? fmtDelta(delta.pillarDeltas.security) : '—'} | OWASP / SOC 2 |`,
  ];

  if (delta) {
    lines.push('');
    if (delta.introducedFindings.length > 0) {
      lines.push(`### Newly Introduced Issues (${delta.introducedFindings.length})`);
      for (const f of delta.introducedFindings.slice(0, 8)) {
        lines.push(
          `- **[${sanitizeMdCell(f.severity).toUpperCase()}]** \`${sanitizeMdCell(f.ruleId)}\` — ${sanitizeMdCell(f.title)} — *Fix:* ${sanitizeMdCell(f.remediation)}`
        );
      }
    } else {
      lines.push('### Regression Check', '- Zero new compliance findings introduced by this PR.');
    }

    if (delta.resolvedFindings.length > 0) {
      lines.push('', `### Resolved Issues (${delta.resolvedFindings.length})`);
      for (const f of delta.resolvedFindings.slice(0, 8)) {
        lines.push(`- ✓ \`${sanitizeMdCell(f.ruleId)}\` — ${sanitizeMdCell(f.title)}`);
      }
    }

    if (delta.addedScripts.length > 0) {
      lines.push('', `### Third-Party Script Drift Radar (+${delta.addedScripts.length} new script(s))`);
      for (const s of delta.addedScripts.slice(0, 6)) {
        lines.push(`- \`${sanitizeMdCell(s.host)}\` [${sanitizeMdCell(s.category)}] — \`${sanitizeMdCell(s.url)}\``);
      }
    }
  } else if ((report.findings || []).length > 0) {
    lines.push('', `### Top Priority Findings (${report.findings.length} open)`);
    for (const f of report.findings.slice(0, 6)) {
      lines.push(
        `- **[${sanitizeMdCell(f.severity).toUpperCase()}]** \`${sanitizeMdCell(f.ruleId)}\` — ${sanitizeMdCell(f.title)} — *Fix:* ${sanitizeMdCell(f.remediation)}`
      );
    }
  }

  if (failureReasons && failureReasons.length > 0) {
    lines.push('', '### Gate Failure Reasons');
    for (const r of failureReasons) {
      lines.push(`- ❌ ${sanitizeMdCell(r)}`);
    }
  }

  lines.push('', '*Audited deterministically by [NormStack](https://normstack.io) — zero LLM hallucinations.*');
  return lines.join('\n');
}

async function runScanRequest(apiUrl, apiKey, url) {
  const headers = { 'Content-Type': 'application/json' };
  if (apiKey) headers['X-API-Key'] = apiKey;
  const res = await fetch(`${apiUrl}/api/v1/scan`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ url, fresh: true }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(`NormStack Audit Error (${url}): ${data.error || res.statusText}`);
  }
  return data;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.url) {
    console.error(
      'Usage: npx normstack-cli --url <https://site.com> [--baseline-url <https://prod.com>] [--markdown-out pr-comment.md] [--api-url <host>] [--min-score 80] [--fail-on critical|high|none]'
    );
    process.exitCode = 2;
    return;
  }

  const previewData = await runScanRequest(args.apiUrl, args.apiKey, args.url);
  const baselineData = args.baselineUrl
    ? await runScanRequest(args.apiUrl, args.apiKey, args.baselineUrl)
    : null;

  const r = previewData.report;
  const delta = computePrDelta(baselineData?.report ?? null, r);

  const failureReasons = [];
  if (r.overallScore < args.minScore) {
    failureReasons.push(`Score ${r.overallScore} is below --min-score ${args.minScore}`);
  }
  if (args.failOn === 'critical' && r.summaryCounts.critical > 0) {
    failureReasons.push(`${r.summaryCounts.critical} critical compliance violation(s) found.`);
  }
  if (args.failOn === 'high' && (r.summaryCounts.critical > 0 || r.summaryCounts.high > 0)) {
    failureReasons.push(
      `${r.summaryCounts.critical} critical and ${r.summaryCounts.high} high violation(s) found.`
    );
  }

  const gatePassed = failureReasons.length === 0;
  const markdown = renderPrCommentMarkdown({
    report: r,
    reportUrl: previewData.reportUrl,
    apiUrl: args.apiUrl,
    delta,
    minScore: args.minScore,
    gatePassed,
    failureReasons,
  });

  if (args.markdownOut) {
    const outPath = path.resolve(args.markdownOut);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, markdown, 'utf8');
  }

  if (args.json) {
    console.log(JSON.stringify({ ...previewData, baseline: baselineData, delta, gatePassed, failureReasons }, null, 2));
  } else {
    console.log(`\n🛡️  NormStack 4-Pillar Compliance Audit — ${r.domain}`);
    console.log(`   Overall Score: ${r.overallScore}/100 (Grade ${r.grade}) | Exposure: ${r.riskExposureLevel}`);
    if (delta) {
      console.log(
        `   PR Delta vs. Baseline: ${fmtDelta(delta.scoreDelta)} pts | +${delta.introducedFindings.length} new | -${delta.resolvedFindings.length} resolved | +${delta.addedScripts.length} new 3P scripts`
      );
    }
    console.log(`   Accessibility (WCAG/EAA): ${r.pillars.a11y.score}/100`);
    console.log(`   EU AI Act Art. 50:        ${r.pillars.ai.score}/100`);
    console.log(`   Privacy & Trackers:       ${r.pillars.privacy.score}/100`);
    console.log(`   Security Posture:         ${r.pillars.security.score}/100`);
    console.log(`   Findings: ${r.summaryCounts.critical} Critical, ${r.summaryCounts.high} High, ${r.summaryCounts.medium} Medium, ${r.summaryCounts.low} Low`);
    console.log(`   Full Report: ${previewData.reportUrl}\n`);
    for (const f of r.findings.slice(0, 8)) {
      console.log(`   [${f.severity.toUpperCase()}] (${f.pillar}) ${f.title}`);
      console.log(`      Citation: ${f.regulation}`);
      console.log(`      Fix:      ${f.remediation}`);
    }
  }

  if (!gatePassed) {
    for (const reason of failureReasons) {
      console.error(`\n❌ Gate failed: ${reason}`);
    }
    process.exitCode = 1;
    return;
  }
  if (!args.json) {
    console.log('\n✅ Compliance gate passed.');
  }
}

const isMain =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  (process.platform === 'win32'
    ? import.meta.url.toLowerCase() === pathToFileURL(path.resolve(process.argv[1])).href.toLowerCase()
    : import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href);

if (isMain) {
  main().catch((err) => {
    console.error('Fatal error:', err.message);
    process.exitCode = 2;
  });
}
