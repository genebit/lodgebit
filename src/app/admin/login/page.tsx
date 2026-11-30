"use client";

/*
 * Responsive contract (admin sign in, outside the admin shell):
 * - Phones and tablets (<lg): a short LoginShowcase banner (clamp 200-320px, inset 12px,
 *   rounded) above one column with logo, heading, Google button, "or" divider and the
 *   email/password form in a 400px column; large touch targets.
 * - lg+: split layout; LoginShowcase (an isometric desk of real Lodgebit screens around a
 *   laptop, a tablet and a phone) sits in a rounded card (32px radius, 16px inset) filling the
 *   left half, with the pitch bottom-left; the same form column is centered on the right.
 */

import { BrandLogo } from "@/components/BrandLogo";
import { LoginShowcase } from "@/components/admin/LoginShowcase";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Divider } from "@astryxdesign/core/Divider";
import { Banner } from "@astryxdesign/core/Banner";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";

/* Google "G" logo SVG */
function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

const schema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

type FormData = z.infer<typeof schema>;

export default function LoginPage() {
  const router = useRouter();
  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(data: FormData) {
    const result = await signIn("credentials", {
      email: data.email,
      password: data.password,
      redirect: false,
    });

    // next-auth v5 answers a rejected sign-in with ok: true and the reason in `error`.
    if (result?.ok && !result.error) {
      router.push("/admin/dashboard");
      router.refresh();
    } else {
      setError("root", { message: "Invalid email or password" });
    }
  }

  async function handleGoogleSignIn() {
    await signIn("google", { callbackUrl: "/admin/dashboard" });
  }

  return (
    <main className="grid min-h-[100dvh] grid-cols-1 grid-rows-[auto_1fr] bg-card lg:grid-cols-2 lg:grid-rows-1">
      {/* Showcase: an isometric desk of real Lodgebit screens around a laptop (LoginShowcase).
          Below lg a short rounded banner above the form; from lg a rounded card filling the
          left half (16px inset), with the pitch on a fade at the bottom. */}
      <div className="relative mx-3 mt-3 h-[clamp(200px,30svh,320px)] overflow-hidden rounded-[24px] bg-background lg:m-4 lg:h-auto lg:rounded-[32px]">
        <LoginShowcase className="absolute inset-0" />
        <div className="absolute inset-x-0 bottom-0 hidden bg-gradient-to-t from-[var(--color-background-body)] from-35% to-transparent px-12 pt-28 pb-12 lg:block">
          <div className="flex max-w-md flex-col gap-2">
            <Heading level={2} textWrap="balance" className="font-display text-[2rem] leading-tight">
              Manage your properties with ease
            </Heading>
            <Text as="p" display="block" color="secondary" textWrap="pretty">
              Track bookings, scan contracts, and keep everything in one place.
            </Text>
          </div>
        </div>
      </div>

      <div className="flex flex-col justify-start px-5 pt-8 pb-8 sm:px-8 lg:justify-center lg:py-10">
        <div className="mx-auto flex w-full max-w-[400px] flex-col gap-8">
          <div className="flex flex-col gap-4">
            <span role="img" aria-label="Lodgebit" className="self-start">
              <BrandLogo size={36} />
            </span>
            <div className="flex flex-col gap-1">
              <Heading level={1} className="font-display text-[2rem] sm:text-[2.25rem]">Sign in to the admin panel</Heading>
              <Text as="p" display="block" color="secondary">
                Use your Google account or your admin email.
              </Text>
            </div>
          </div>

          <div className="flex flex-col gap-5">
            <Button
              type="button"
              variant="secondary"
              size="lg"
              width="100%"
              label="Sign in with Google"
              icon={<GoogleIcon />}
              onClick={handleGoogleSignIn}
            />

            <Divider label="or" />

            <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
              <Controller
                control={control}
                name="email"
                render={({ field }) => (
                  <TextInput
                    label="Email"
                    type="email"
                    size="lg"
                    isRequired
                    placeholder="admin@example.com"
                    autoComplete="email"
                    inputMode="email"
                    autoCapitalize="none"
                    enterKeyHint="next"
                    htmlName={field.name}
                    value={field.value}
                    onChange={(v) => field.onChange(v)}
                    status={errors.email ? { type: "error", message: errors.email.message } : undefined}
                  />
                )}
              />
              <Controller
                control={control}
                name="password"
                render={({ field }) => (
                  <TextInput
                    label="Password"
                    type="password"
                    size="lg"
                    isRequired
                    placeholder="Your password"
                    autoComplete="current-password"
                    enterKeyHint="go"
                    htmlName={field.name}
                    value={field.value}
                    onChange={(v) => field.onChange(v)}
                    status={errors.password ? { type: "error", message: errors.password.message } : undefined}
                  />
                )}
              />
              {errors.root && <Banner status="error" title={errors.root.message} />}
              <Button
                type="submit"
                variant="primary"
                size="lg"
                width="100%"
                label={isSubmitting ? "Signing in…" : "Sign In"}
                isLoading={isSubmitting}
              />
            </form>
          </div>
        </div>
      </div>
    </main>
  );
}
