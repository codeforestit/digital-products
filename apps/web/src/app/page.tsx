import { USER_ROLES } from "@digital-product/shared";

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8 text-center">
      <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
        Digital Product E-Commerce Platform
      </h1>
      <p className="mt-4 text-lg text-muted-foreground">
        Fast, SEO-friendly digital product store in Bangladesh with local MFS payments.
      </p>
      <div className="mt-6 inline-flex items-center rounded-full bg-secondary px-4 py-1.5 text-sm font-medium">
        Monorepo initialized &bull; Role Context: {USER_ROLES.CUSTOMER}
      </div>
    </main>
  );
}
