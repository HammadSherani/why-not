import Image from "next/image";

const button = "inline-flex h-11 items-center justify-center rounded-lg px-5 text-sm font-semibold transition";
export const statusButton = {
  primary: `${button} bg-gradient-to-r from-[#ff5870] to-[#ff7651] text-white hover:opacity-90`,
  secondary: `${button} border border-black/20 hover:bg-black/5 dark:border-white/25 dark:hover:bg-white/10`,
};

/** Full-page message for "not found" and "something went wrong". */
export default function StatusPage({
  code,
  title,
  text,
  children,
}: {
  code?: string;
  title: string;
  text: string;
  children: React.ReactNode;
}) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-white px-5 py-16 text-center text-black dark:bg-black dark:text-white">
      <Image src="/assets/logo.png" alt="WhyNot" width={90} height={58} className="hidden h-auto w-16 dark:block" />
      <Image src="/assets/logo-black.png" alt="WhyNot" width={90} height={58} className="block h-auto w-16 dark:hidden" />
      {code && <p className="mt-8 text-6xl font-bold text-[#ff5870]">{code}</p>}
      <h1 className={`${code ? "mt-3" : "mt-8"} text-2xl font-semibold sm:text-3xl`}>{title}</h1>
      <p className="mt-2 max-w-sm text-sm text-black/60 dark:text-white/60">{text}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">{children}</div>
    </main>
  );
}
