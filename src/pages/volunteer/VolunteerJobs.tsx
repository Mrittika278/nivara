import { useState } from "react";
import { CheckCircle2, MapPin, ShieldCheck, Truck } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { nivaraApi } from "../../services/api";
import { pushNotification } from "../../services/notifications";
import { storage } from "../../services/storage";
import type { DeliveryAssignment } from "../../types/domain";

export default function VolunteerJobs() {
  const { user } = useAuth();
  const [assignments, setAssignments] = useState<DeliveryAssignment[]>(() =>
    storage.getAssignments()
  );
  const shelters = storage.getShelters();
  const shelterMap = new Map(shelters.map((s) => [s.id, s]));
  const [feedback, setFeedback] = useState<string | null>(null);

  const unassignedJobs = assignments.filter(
    (a) => !a.volunteerId && a.status === "Assigned"
  );

  async function handleAcceptJob(jobId: string) {
    const result = await nivaraApi.acceptJob(jobId, user?.id ?? "vol-1");
    if (!result.ok || !result.data) {
      setFeedback(
        result.error ??
          "Conflict: this delivery job was already accepted by another volunteer."
      );
      setAssignments(storage.getAssignments());
      return;
    }

    const updated = storage.getAssignments();
    setAssignments(updated);

    const target = result.data;
    const shelter = shelterMap.get(target.shelterId);
    pushNotification({
      audience: "Volunteer",
      title: "Delivery Job Accepted",
      message: `${user?.name ?? "Volunteer"} accepted ${target.quantity} × ${
        target.itemName
      } to ${shelter?.name ?? "Shelter"}.`,
      severity: "success",
    });
    setFeedback(
      `Accepted delivery job: ${target.quantity} × ${target.itemName} from ${
        target.pickupCentre
      } to ${shelter?.name ?? "Shelter"} (${
        result.source === "aws-api" ? "Saved to AWS DynamoDB" : "Demo fallback"
      }).`
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="breadcrumb">Pages / Delivery Jobs</span>
        <h1 className="text-2xl font-bold text-[#1e3029] mt-1">
          Available Delivery Jobs
        </h1>
        <p className="text-xs text-[#7c8c83] mt-1">
          Accept unassigned pickup &amp; delivery jobs. Conflict guards ensure
          only one volunteer can claim each job.
        </p>
      </div>

      {feedback && (
        <div className="flex items-center justify-between gap-2 bg-[#e4f3e8] border border-[#b9dfc4] text-[#1e6848] rounded-xl px-4 py-3 text-xs font-medium">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 size={15} /> {feedback}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-[#e3eae4] p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-[#1e3029]">
            Unassigned Jobs ({unassignedJobs.length})
          </h3>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1e6848]">
            <ShieldCheck size={14} /> Single-claim lock enabled
          </span>
        </div>

        {unassignedJobs.length === 0 ? (
          <div className="text-center py-10 text-sm text-[#7c8c83] border border-dashed border-[#dfe7e1] rounded-xl space-y-1">
            <Truck size={26} className="mx-auto text-[#8ca095] mb-2" />
            <p className="font-medium text-[#294536]">
              No unassigned delivery jobs right now.
            </p>
            <p className="text-xs">
              New jobs appear here when Collection Centres or RescueMatch create
              unassigned allocations.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {unassignedJobs.map((job) => {
              const shelter = shelterMap.get(job.shelterId);
              return (
                <div
                  key={job.id}
                  className="rounded-xl border border-[#e3eae4] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <strong className="text-sm text-[#1e3029]">
                      {job.quantity} × {job.itemName}
                    </strong>
                    <p className="text-xs text-[#566d60] flex items-center gap-1">
                      <MapPin size={12} className="text-[#1e6848]" />
                      {job.pickupCentre} &rarr;{" "}
                      <strong>
                        {shelter?.name ?? "Shelter"} ({shelter?.city ?? "—"})
                      </strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAcceptJob(job.id)}
                    className="px-4 py-2 rounded-lg bg-[#1e6848] hover:bg-[#175339] text-white text-xs font-semibold cursor-pointer shrink-0"
                  >
                    Accept Job
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
