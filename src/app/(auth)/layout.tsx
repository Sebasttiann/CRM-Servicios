export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
      <h1 className="mb-6 text-center text-2xl font-bold">CRM Light</h1>
      <div className="rounded-2xl border border-black/10 p-6 shadow-sm dark:border-white/15">
        {children}
      </div>
    </main>
  );
}
