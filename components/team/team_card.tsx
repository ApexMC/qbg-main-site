import Image from "next/image";
import Link from "next/link";

function TeamCard({
  member,
  offsetClass,
  eager,
}: {
  member: {
    name: string;
    title: string;
    img: string;
    slug: string;
    bio: string;
  };
  offsetClass?: string;
  eager: boolean;
}) {
  const card = (
    <div className="relative z-10 transition-transform duration-300 group-hover:-translate-y-1">
      {/* Image */}
      <div className="relative aspect-4/5 bg-transparent">
        <Image
          src={member.img}
          alt=""
          loading={eager ? "eager" : "lazy"}
          fill
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          className="object-contain object-bottom transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>

      {/* Basic Info */}
      <div data-snow="card" className="relative rounded-2xl bg-card p-4 shadow-sm ring-1 ring-border transition-shadow duration-300 group-hover:shadow-xl">
        <div className="text-base font-semibold text-foreground">{member.name}</div>
        <div className="mt-1 text-sm font-normal text-muted-foreground">{member.title}</div>
      </div>
    </div>
  );
  if (!member.bio.trim()) return <div className={offsetClass}>{card}</div>;
  return (
    <Link
      href={`/about/${member.slug}`}
      className={`group relative isolate block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${offsetClass ?? ""}`}
    >
      {card}
    </Link>
  );
}

export default TeamCard;
