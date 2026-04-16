import { AppShell } from "../../components/app-shell";
import { SectionCard } from "../../components/section-card";

export default function SettingsPage() {
  return (
    <AppShell
      eyebrow="Configuration"
      title="Provider and environment settings"
      description="Review provider setup, queue health, and operational controls."
    >
      <div className="grid-2">
        <SectionCard title="Providers" subtitle="Check the core services that power generation and storage.">
          <div className="bullet-list">
            <div className="bullet-item">
              <strong>LLM provider</strong>
              <span>Choose the model provider used for generation and previews.</span>
            </div>
            <div className="bullet-item">
              <strong>Storage driver</strong>
              <span>Control where uploaded and generated files are stored.</span>
            </div>
            <div className="bullet-item">
              <strong>Enrichment driver</strong>
              <span>Configure the source used to enrich company and lead context.</span>
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Operations" subtitle="Use these controls to keep the workspace healthy.">
          <div className="bullet-list">
            <div className="bullet-item">
              <strong>Reset seed data</strong>
              <span>Reset the workspace to a known starting point when needed.</span>
            </div>
            <div className="bullet-item">
              <strong>Check queue status</strong>
              <span>View worker connectivity and job backlogs.</span>
            </div>
            <div className="bullet-item">
              <strong>Inspect provider config</strong>
              <span>Verify API keys and storage paths without exposing secrets in the UI.</span>
            </div>
          </div>
        </SectionCard>
      </div>
    </AppShell>
  );
}
