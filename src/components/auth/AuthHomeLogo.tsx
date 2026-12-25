import Image from "next/image";
import Link from "next/link";

/** The logo in the top-left corner of the sign-in screens: takes the visitor back to the home page. */
export default function AuthHomeLogo() {
  return (
    <Link
      href="/"
      aria-label="WhyNot? home"
      className="absolute left-4 top-4 z-20 rounded-lg transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white sm:left-8 sm:top-6"
    >
      <Image src="/assets/logo.png" alt="WhyNot?" width={72} height={46} priority className="h-auto w-14 sm:w-16" />
    </Link>
  );
}
