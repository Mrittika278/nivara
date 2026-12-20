import type { ReactNode } from "react";

interface ComingSoonProps {
  title: string;
  breadcrumb: string;
  description: string;
  phase: string;
  icon: ReactNode;
}

export default function ComingSoon({
  title,
  breadcrumb,
  description,
  phase,
  icon,
}: ComingSoonProps) {
  return (
    <div className="space-y-6">
      <div>
        <span className="breadcrumb">Pages / {breadcrumb}</span>
        <h1 className="text-2xl font-bold text-[#1e3029] mt-1">{title}</h1>
      </div>

      <div className="bg-white rounded-2xl border border-[#e3eae4] p-10 text-center max-w-xl mx-auto mt-10 shadow-sm">
        <div className="w-14 h-14 rounded-2xl bg-[#e4f3e8] text-[#1e6848] flex items-center justify-center mx-auto mb-4">
          {icon}
        </div>
        <span className="inline-block text-xs font-semibold uppercase tracking-wider bg-[#f6f8f7] text-[#1e6848] px-3 py-1 rounded-full mb-3">
          {phase}
        </span>
        <h2 className="text-xl font-bold text-[#1e3029] mb-2">{title}</h2>
        <p className="text-sm text-[#6a7d72] leading-relaxed">{description}</p>
      </div>
    </div>
  );
}
