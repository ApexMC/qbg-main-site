import Link from "next/link";
import { Button } from "@/components/ui/button";

const LogonButton = () => {
  return (
    <Button asChild className="rounded-full bg-foreground px-5 font-semibold text-background hover:bg-foreground/85">
      <Link href="/sign-in">Sign In</Link>
    </Button>
  );
};

export default LogonButton;
