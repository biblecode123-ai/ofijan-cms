export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-auto border-t border-[#E0E1DA]">
      <div className="flex items-center justify-between gap-3 px-6 py-4 font-mono text-[11px] text-[#6E6D78]">
        <p className="flex items-center gap-2">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#D99A1E]" />
          Ofijan Workspace
        </p>
        <p>{year}</p>
      </div>
    </footer>
  );
}
