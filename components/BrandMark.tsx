type BrandMarkProps = {
  size?: "sm" | "md" | "lg";
};

export default function BrandMark({ size = "md" }: BrandMarkProps) {
  const dimensions = size === "sm" ? "h-7 w-7" : size === "lg" ? "h-11 w-11" : "h-8 w-8";
  return (
    <span
      aria-hidden="true"
      className={`${dimensions} inline-flex shrink-0 items-center justify-center rounded-[4px] bg-navy-900 dark:bg-navy-700`}
    >
      <span className="grid grid-cols-2 gap-[3px]">
        <span className="h-[5px] w-[5px] rounded-[1px] bg-white" />
        <span className="h-[5px] w-[5px] rounded-[1px] bg-white" />
        <span className="h-[5px] w-[5px] rounded-[1px] bg-white" />
        <span className="h-[5px] w-[5px] rounded-[1px] bg-[#8eabc9]" />
      </span>
    </span>
  );
}
