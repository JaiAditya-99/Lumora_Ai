import type { Metadata } from "next";
import { Download, ExternalLink, Smartphone } from "lucide-react";
import { PageHero } from "@/components/ui";
import { InstallAppButton } from "@/components/install-app-button";

export const metadata: Metadata = { title: "Download Android APK & Mobile App" };

const APK_WORKFLOW_URL =
  "https://github.com/JaiAditya-99/Lumora_Ai/actions/workflows/build-android-apk.yml";

export default function Page() {
  return (
    <>
      <PageHero
        eyebrow="Android APK & Mobile App"
        title="Download Lumora AI on your phone."
        description="Get Lumora AI as a native Android APK built automatically via Capacitor and GitHub Actions, or install the instant mobile app straight from your browser."
      />
      <section className="section">
        <div className="container-page max-w-4xl space-y-8">
          {/* Native Android APK Section */}
          <section className="card border-brand-700 bg-brand-50" aria-labelledby="apk-download-heading">
            <div className="flex flex-wrap items-start gap-4">
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-brand-700 text-white">
                <Smartphone size={28} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="eyebrow mb-1">Native Android APK (Capacitor)</p>
                <h2 id="apk-download-heading" className="text-2xl font-bold text-navy-900">
                  Build &amp; download the real Android .apk
                </h2>
                <p className="mt-2 text-base leading-7 text-brand-900">
                  The repository includes a ready-to-run Capacitor Android configuration and GitHub
                  Actions workflow with native permissions for <strong>Camera</strong>,{" "}
                  <strong>Microphone</strong>, <strong>GPS Location</strong>, and{" "}
                  <strong>Internet</strong>.
                </p>
                <ol className="mt-4 list-decimal space-y-2 pl-5 text-base leading-7 text-navy-900">
                  <li>
                    Open the <strong>Build Android APK</strong> workflow on GitHub below.
                  </li>
                  <li>
                    Click <strong>Run workflow</strong>, enter your deployed Lumora AI HTTPS URL,
                    and wait for the build to finish.
                  </li>
                  <li>
                    Download the <strong>Lumora-AI-Android-APK</strong> artifact and install{" "}
                    <code>app-debug.apk</code> on your Android phone (enable{" "}
                    <em>Install from unknown sources</em> when prompted).
                  </li>
                </ol>
                <a
                  href={APK_WORKFLOW_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="button-primary mt-6"
                >
                  <Download size={20} aria-hidden="true" />
                  Open Android APK Builder on GitHub
                  <ExternalLink size={16} aria-hidden="true" />
                </a>
              </div>
            </div>
          </section>

          {/* Instant Browser Install Fallback */}
          <InstallAppButton />
        </div>
      </section>
    </>
  );
}
