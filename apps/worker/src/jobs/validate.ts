import { getGeneratedContent, getGenerationJob, updateGenerationJob } from "../lib/generation-store";

function buildFindings(text: string) {
  const findings: Array<{ severity: "pass" | "warn" | "fail"; message: string }> = [];

  if (!text.trim()) {
    findings.push({
      severity: "fail",
      message: "Generated content is empty."
    });
  }

  if (/TODO|placeholder|lorem ipsum/i.test(text)) {
    findings.push({
      severity: "warn",
      message: "Generated content still contains placeholder language."
    });
  }

  if (text.length < 80) {
    findings.push({
      severity: "warn",
      message: "Generated content is very short and may need more detail."
    });
  }

  if (findings.length === 0) {
    findings.push({
      severity: "pass",
      message: "Generated content passed the basic review checks."
    });
  }

  return findings;
}

export async function processValidateJob(jobId: string) {
  const job = await getGenerationJob(jobId);

  if (!job) {
    return {
      status: "not_found" as const,
      message: "Validation job not found."
    };
  }

  const generatedContentId =
    typeof job.output.generatedContentId === "string"
      ? job.output.generatedContentId
      : typeof job.input.generatedContentId === "string"
        ? job.input.generatedContentId
        : null;

  if (!generatedContentId) {
    await updateGenerationJob(jobId, {
      status: "failed",
      error: "No generated content ID was supplied for validation.",
      output: {
        ...job.output,
        validationStatus: "failed",
        findings: []
      }
    });

    return {
      status: "failed" as const,
      message: "No generated content ID was supplied for validation."
    };
  }

  const content = await getGeneratedContent(generatedContentId);

  if (!content) {
    await updateGenerationJob(jobId, {
      status: "failed",
      error: `Generated content ${generatedContentId} was not found.`,
      output: {
        ...job.output,
        validationStatus: "failed",
        findings: []
      }
    });

    return {
      status: "failed" as const,
      message: `Generated content ${generatedContentId} was not found.`
    };
  }

  const findings = buildFindings(content.bodyText ?? "");
  const validationStatus = findings.some((item) => item.severity === "fail")
    ? "failed"
    : findings.some((item) => item.severity === "warn")
      ? "warn"
      : "pass";
  const jobStatus = validationStatus === "failed" ? "failed" : "succeeded";

  await updateGenerationJob(jobId, {
    status: jobStatus,
    output: {
      ...job.output,
      generatedContentId,
      validationStatus,
      findings
    }
  });

  return {
    status: jobStatus as "failed" | "succeeded",
    message: "Validation completed.",
    validationStatus,
    findings
  };
}
