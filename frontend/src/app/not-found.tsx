import Link from "next/link";
import { ArrowLeft, GitBranch } from "lucide-react";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center px-6">
      <div className="panel max-w-md p-8 text-center">
        <div className="mx-auto mb-5 grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-sky-400 to-indigo-500 text-white">
          <GitBranch size={20} />
        </div>
        <p className="font-mono text-4xl font-semibold text-slate-700">404</p>
        <h1 className="mt-3 text-lg font-semibold text-white">
          This trail has gone cold
        </h1>
        <p className="mt-2 text-[13px] leading-relaxed text-slate-400">
          The page you were looking for is not part of this investigation. Head
          back to ChronoGraph and ask a question instead.
        </p>
        <Link href="/" className="btn-primary mt-6 inline-flex">
          <ArrowLeft size={15} /> Back to ChronoGraph
        </Link>
      </div>
    </main>
  );
}
