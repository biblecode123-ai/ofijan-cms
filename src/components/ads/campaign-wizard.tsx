"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, CheckCircle2, ChevronLeft, ChevronRight, Loader2, Plus, Save, Send, Trash2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import { advertisersApi, agreementsApi, audiencesApi, campaignsApi, placementsApi } from "@/lib/ads-system/api";
import { formatDate, formatDateTime, formatMoney, fromLocalInput, humanize } from "@/lib/ads-system/format";
import {
  LAST_FORM_STEP,
  WIZARD_STEPS,
  campaignToForm,
  emptyCampaignForm,
  formToCampaignInput,
  placementChoices,
  presetCategoryRules,
  validateCampaignForm,
  validateCampaignStep,
  type CampaignFormValues,
  type WizardStepKey,
} from "@/lib/ads-system/schemas";
import {
  CAMPAIGN_TYPES,
  CHANNELS,
  type Advertiser,
  type Agreement,
  type AudienceOptions,
  type Campaign,
  type Channel,
  type Eligibility,
  type Placement,
  type TargetMode,
  type TargetRuleType,
} from "@/lib/ads-system/types";
import { CheckboxPill, ErrorState, Field, LoadingState, NativeSelect, StatusBadge, errorMessage } from "./ads-ui";
import { CreativesManager } from "./creatives-manager";

const EMPTY_AUDIENCES: AudienceOptions = { audiences: [], departments: [], categories: [] };

/** Map backend validation field names to wizard steps. */
const FIELD_STEP: Record<string, WizardStepKey> = {
  advertiser_id: "advertiser",
  agreement_id: "advertiser",
  agreement_exception_reason: "advertiser",
  campaign_name: "details",
  campaign_description: "details",
  campaign_type: "details",
  priority: "details",
  delivery_mode: "details",
  placements: "placements",
  targeting: "targeting",
  start_at: "schedule",
  end_at: "schedule",
  frequency_cap_daily: "limits",
  frequency_cap_total: "limits",
  cooldown_seconds: "limits",
  daily_limit: "limits",
  total_impression_target: "limits",
  total_click_target: "limits",
};

export function ruleLabel(
  rule: { rule_type: TargetRuleType; value: string },
  audiences: AudienceOptions,
): string {
  if (rule.rule_type === "audience") {
    return audiences.audiences.find((a) => a.value === rule.value)?.label ?? humanize(rule.value);
  }
  if (rule.rule_type === "department") {
    return audiences.departments.find((d) => String(d.id) === String(rule.value))?.name ?? `Department #${rule.value}`;
  }
  const cat = audiences.categories.find((c) => c.slug === rule.value || String(c.id) === String(rule.value));
  return cat?.name ?? rule.value;
}

export function CampaignWizard({
  campaign,
  defaultAdvertiserId,
  defaultAgreementId,
}: {
  campaign?: Campaign | null;
  defaultAdvertiserId?: string;
  defaultAgreementId?: string;
}) {
  const router = useRouter();
  const isEdit = !!campaign;
  const [values, setValues] = useState<CampaignFormValues>(() => {
    if (campaign) return campaignToForm(campaign);
    const v = emptyCampaignForm();
    return { ...v, advertiser_id: defaultAdvertiserId ?? "", agreement_id: defaultAgreementId ?? "" };
  });
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<Campaign | null>(campaign ?? null);
  const [dirty, setDirty] = useState(!campaign);
  const [saving, setSaving] = useState(false);

  const [advertisers, setAdvertisers] = useState<Advertiser[]>([]);
  const [agreements, setAgreements] = useState<Agreement[]>([]);
  const [placements, setPlacements] = useState<Placement[]>([]);
  const [audiences, setAudiences] = useState<AudienceOptions>(EMPTY_AUDIENCES);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [optionsError, setOptionsError] = useState<string | null>(null);

  const [eligibility, setEligibility] = useState<Eligibility | null>(null);
  const [eligibilityLoading, setEligibilityLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadOptions = useCallback(async () => {
    setOptionsLoading(true);
    setOptionsError(null);
    try {
      const [a, p, au] = await Promise.all([advertisersApi.options(), placementsApi.list(), audiencesApi.get()]);
      setAdvertisers(a);
      setPlacements(p);
      setAudiences(au);
    } catch (err) {
      setOptionsError(errorMessage(err, "Couldn't load advertisers, placements and audiences."));
    } finally {
      setOptionsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOptions();
  }, [loadOptions]);

  // Agreements of the chosen advertiser.
  useEffect(() => {
    const id = Number(values.advertiser_id);
    if (!id) {
      setAgreements([]);
      return;
    }
    let alive = true;
    agreementsApi
      .forAdvertiser(id)
      .then((list) => alive && setAgreements(list))
      .catch(() => alive && setAgreements([]));
    return () => {
      alive = false;
    };
  }, [values.advertiser_id]);

  const set = <K extends keyof CampaignFormValues>(key: K, value: CampaignFormValues[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => ({ ...e, [key as string]: "" }));
    setDirty(true);
  };

  const stepKey = WIZARD_STEPS[step].key;
  const selectedAgreement = agreements.find((g) => String(g.id) === values.agreement_id) ?? null;

  const choices = useMemo(() => placementChoices(placements, values.channels), [placements, values.channels]);

  const save = async (): Promise<Campaign | null> => {
    const all = validateCampaignForm(values);
    const firstBad = WIZARD_STEPS.findIndex((s) => all[s.key]);
    if (firstBad !== -1 && firstBad <= LAST_FORM_STEP) {
      setStep(firstBad);
      setErrors(all[WIZARD_STEPS[firstBad].key] ?? {});
      toast.error("Fix the highlighted fields first.");
      return null;
    }
    setSaving(true);
    try {
      const input = formToCampaignInput(values);
      const result = saved ? await campaignsApi.update(saved.id, input) : await campaignsApi.create(input);
      const merged = result && typeof result === "object" && "id" in result ? result : saved;
      setSaved(merged);
      setDirty(false);
      // The draft now exists: point the address bar at its edit page so a
      // refresh or a shared link reopens this campaign, not a blank wizard.
      if (!saved && merged?.id && typeof window !== "undefined") {
        window.history.replaceState(null, "", `/admin/ads/campaigns/${merged.id}/edit`);
      }
      toast.success(saved ? "Campaign saved." : "Campaign saved as a draft.");
      return merged;
    } catch (err) {
      if (err instanceof ApiError && err.errors) {
        const byStep: Partial<Record<WizardStepKey, Record<string, string>>> = {};
        for (const [field, msgs] of Object.entries(err.errors)) {
          const base = field.split(".")[0];
          const s = FIELD_STEP[base];
          if (s) byStep[s] = { ...(byStep[s] ?? {}), [base]: msgs[0] };
        }
        const idx = WIZARD_STEPS.findIndex((s) => byStep[s.key]);
        if (idx !== -1) {
          setStep(idx);
          setErrors(byStep[WIZARD_STEPS[idx].key] ?? {});
        }
      }
      toast.error(errorMessage(err, "Couldn't save the campaign."));
      return null;
    } finally {
      setSaving(false);
    }
  };

  const loadEligibility = useCallback(async (id: number) => {
    setEligibilityLoading(true);
    try {
      setEligibility(await campaignsApi.eligibility(id));
    } catch {
      setEligibility(null);
    } finally {
      setEligibilityLoading(false);
    }
  }, []);

  const goTo = async (target: number) => {
    if (target === step) return;
    if (target > step && step <= LAST_FORM_STEP) {
      const e = validateCampaignStep(stepKey, values);
      if (Object.keys(e).length) {
        setErrors(e);
        return;
      }
    }
    // Leaving the form steps: the campaign must be saved before creatives.
    if (target > LAST_FORM_STEP && (dirty || !saved)) {
      const result = await save();
      if (!result) return;
    }
    setErrors({});
    setStep(target);
  };

  useEffect(() => {
    if (stepKey === "review" && saved?.id) loadEligibility(saved.id);
  }, [stepKey, saved?.id, loadEligibility]);

  const saveAndClose = async () => {
    const result = await save();
    if (result?.id) router.push(`/admin/ads/campaigns/${result.id}`);
  };

  const submitForApproval = async () => {
    if (!saved) return;
    setSubmitting(true);
    try {
      await campaignsApi.submit(saved.id);
      toast.success("Campaign sent for approval.");
      router.push(`/admin/ads/campaigns/${saved.id}`);
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't submit the campaign."));
    } finally {
      setSubmitting(false);
    }
  };

  if (optionsLoading) return <LoadingState label="Loading campaign options…" />;
  if (optionsError) return <ErrorState message={optionsError} onRetry={loadOptions} />;

  const canSubmit = saved && (saved.campaign_status === "draft" || saved.campaign_status === "rejected");

  return (
    <div className="grid gap-6 lg:grid-cols-[230px_1fr]">
      <nav aria-label="Wizard steps" className="space-y-1">
        {WIZARD_STEPS.map((s, i) => {
          const locked = i > LAST_FORM_STEP && !saved && i > step;
          return (
            <button
              key={s.key}
              type="button"
              disabled={locked || saving}
              onClick={() => goTo(i)}
              className={`flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors ${
                i === step ? "bg-primary text-primary-foreground" : "hover:bg-slate-100 dark:hover:bg-slate-800"
              } ${locked ? "cursor-not-allowed opacity-50" : ""}`}
              aria-current={i === step ? "step" : undefined}
            >
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] ${
                  i === step ? "border-primary-foreground" : i < step ? "border-emerald-500 bg-emerald-500 text-white" : "border-slate-300"
                }`}
              >
                {i < step ? <Check className="h-3 w-3" /> : i + 1}
              </span>
              {s.title}
            </button>
          );
        })}
      </nav>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg">
            Step {step + 1} of {WIZARD_STEPS.length}: {WIZARD_STEPS[step].title}
          </CardTitle>
          {saved && <StatusBadge status={saved.campaign_status} />}
        </CardHeader>
        <CardContent className="space-y-5">
          {stepKey === "advertiser" && (
            <div className="grid gap-4">
              <Field label="Advertiser" htmlFor="w-advertiser" required error={errors.advertiser_id}>
                <NativeSelect
                  id="w-advertiser"
                  value={values.advertiser_id}
                  onChange={(e) => {
                    set("advertiser_id", e.target.value);
                    set("agreement_id", "");
                  }}
                >
                  <option value="">Choose an advertiser…</option>
                  {advertisers
                    .filter((a) => a.status === "active" || String(a.id) === values.advertiser_id)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.company_name}
                      </option>
                    ))}
                </NativeSelect>
              </Field>
              <CheckboxPill
                label="Run without an agreement (exception)"
                hint="Use only for approved exceptions, such as internal promotions. A reason is required and is kept in the audit log."
                checked={values.use_exception}
                onChange={(on) => set("use_exception", on)}
              />
              {values.use_exception ? (
                <Field label="Exception reason" htmlFor="w-exception" required error={errors.agreement_exception_reason}>
                  <Textarea
                    id="w-exception"
                    rows={3}
                    value={values.agreement_exception_reason}
                    onChange={(e) => set("agreement_exception_reason", e.target.value)}
                  />
                </Field>
              ) : (
                <Field
                  label="Agreement"
                  htmlFor="w-agreement"
                  required
                  error={errors.agreement_id}
                  hint={values.advertiser_id && agreements.length === 0 ? "This advertiser has no agreements yet." : undefined}
                >
                  <NativeSelect id="w-agreement" value={values.agreement_id} onChange={(e) => set("agreement_id", e.target.value)} disabled={!values.advertiser_id}>
                    <option value="">Choose an agreement…</option>
                    {agreements.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.agreement_number} · {g.title} ({humanize(g.agreement_status)}, {humanize(g.payment_status)})
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
              )}
              {selectedAgreement && !values.use_exception && (
                <div className="rounded-md border bg-slate-50 p-3 text-sm dark:bg-slate-900">
                  <p>
                    {formatDate(selectedAgreement.start_date)} – {formatDate(selectedAgreement.end_date)} ·{" "}
                    {formatMoney(selectedAgreement.total_amount, selectedAgreement.currency)}
                  </p>
                  <p className="mt-1 flex flex-wrap gap-1.5">
                    <StatusBadge status={selectedAgreement.agreement_status} />
                    <StatusBadge status={selectedAgreement.payment_status} />
                  </p>
                  {selectedAgreement.payment_status !== "paid" && (
                    <p className="mt-2 text-xs text-amber-700">
                      This agreement isn't fully paid. Approval will need a payment override reason.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {stepKey === "details" && (
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Campaign name" htmlFor="w-name" required error={errors.campaign_name} className="md:col-span-2">
                <Input id="w-name" value={values.campaign_name} onChange={(e) => set("campaign_name", e.target.value)} maxLength={255} />
              </Field>
              <Field label="Description" htmlFor="w-desc" error={errors.campaign_description} className="md:col-span-2">
                <Textarea id="w-desc" rows={3} value={values.campaign_description} onChange={(e) => set("campaign_description", e.target.value)} />
              </Field>
              <Field label="Campaign type" htmlFor="w-type" error={errors.campaign_type}>
                <NativeSelect id="w-type" value={values.campaign_type} onChange={(e) => set("campaign_type", e.target.value as CampaignFormValues["campaign_type"])}>
                  {CAMPAIGN_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {humanize(t)}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Priority (0–100)" htmlFor="w-priority" error={errors.priority} hint="Higher priority campaigns are served first.">
                <Input id="w-priority" inputMode="numeric" value={values.priority} onChange={(e) => set("priority", e.target.value)} />
              </Field>
              <Field label="Delivery" htmlFor="w-delivery" error={errors.delivery_mode}>
                <NativeSelect id="w-delivery" value={values.delivery_mode} onChange={(e) => set("delivery_mode", e.target.value as "even" | "asap")}>
                  <option value="even">Even (spread across the schedule)</option>
                  <option value="asap">As fast as possible</option>
                </NativeSelect>
              </Field>
            </div>
          )}

          {stepKey === "channels" && (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">Where should this campaign appear?</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {CHANNELS.map((c) => (
                  <CheckboxPill
                    key={c}
                    label={humanize(c)}
                    hint={c === "website" ? "ofijan.com" : "Ofijan Android app"}
                    checked={values.channels.includes(c)}
                    onChange={(on) =>
                      set("channels", on ? Array.from(new Set([...values.channels, c])) : values.channels.filter((x) => x !== c))
                    }
                  />
                ))}
              </div>
              {selectedAgreement?.channels?.length ? (
                <p className="text-xs text-muted-foreground">
                  The agreement covers: {selectedAgreement.channels.map(humanize).join(", ")}.
                </p>
              ) : null}
              {errors.channels && <p className="text-xs text-red-600">{errors.channels}</p>}
            </div>
          )}

          {stepKey === "placements" && (
            <div className="space-y-4">
              {selectedAgreement?.placement_keys?.length ? (
                <p className="text-xs text-muted-foreground">The agreement covers: {selectedAgreement.placement_keys.join(", ")}.</p>
              ) : null}
              {values.channels.map((channel: Channel) => {
                const rows = choices.filter((c) => c.channel === channel);
                return (
                  <div key={channel}>
                    <p className="mb-2 text-sm font-medium">{humanize(channel)}</p>
                    {rows.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No placements support this channel.</p>
                    ) : (
                      <div className="grid gap-2 sm:grid-cols-2">
                        {rows.map(({ placement: p }) => {
                          const checked = values.placements.some((x) => x.placement_key === p.placement_key && x.channel === channel);
                          return (
                            <CheckboxPill
                              key={`${channel}-${p.placement_key}`}
                              label={p.placement_name}
                              hint={[
                                p.aspect_ratio,
                                p.recommended_width ? `${p.recommended_width}×${p.recommended_height ?? "?"}` : null,
                                p.is_active ? null : "inactive",
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                              checked={checked}
                              onChange={(on) =>
                                set(
                                  "placements",
                                  on
                                    ? [...values.placements, { placement_key: p.placement_key, channel }]
                                    : values.placements.filter((x) => !(x.placement_key === p.placement_key && x.channel === channel)),
                                )
                              }
                            />
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
              {errors.placements && <p className="text-xs text-red-600">{errors.placements}</p>}
            </div>
          )}

          {stepKey === "targeting" && (
            <TargetingStep values={values} audiences={audiences} onChange={(rules) => set("targeting", rules)} />
          )}

          {stepKey === "schedule" && (
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Starts" htmlFor="w-start" required error={errors.start_at}>
                <Input id="w-start" type="datetime-local" value={values.start_at} onChange={(e) => set("start_at", e.target.value)} />
              </Field>
              <Field label="Ends" htmlFor="w-end" required error={errors.end_at}>
                <Input id="w-end" type="datetime-local" value={values.end_at} onChange={(e) => set("end_at", e.target.value)} />
              </Field>
              {selectedAgreement && (
                <p className="text-xs text-muted-foreground md:col-span-2">
                  Agreement period: {formatDate(selectedAgreement.start_date)} – {formatDate(selectedAgreement.end_date)}.
                </p>
              )}
            </div>
          )}

          {stepKey === "limits" && (
            <div className="grid gap-4 md:grid-cols-2">
              {(
                [
                  ["frequency_cap_daily", "Max views per viewer per day", "Leave empty for the placement default."],
                  ["frequency_cap_total", "Max views per viewer in total", undefined],
                  ["cooldown_seconds", "Cooldown between views (seconds)", undefined],
                  ["daily_limit", "Daily impression limit", "Across all viewers."],
                  ["total_impression_target", "Impression target", "Used for progress reporting."],
                  ["total_click_target", "Click target", undefined],
                ] as const
              ).map(([key, label, hint]) => (
                <Field key={key} label={label} htmlFor={`w-${key}`} error={errors[key]} hint={hint}>
                  <Input id={`w-${key}`} inputMode="numeric" value={values[key]} onChange={(e) => set(key, e.target.value)} />
                </Field>
              ))}
            </div>
          )}

          {stepKey === "creatives" &&
            (saved ? (
              <CreativesManager campaign={saved} placements={placements} onChanged={() => campaignsApi.get(saved.id).then(setSaved).catch(() => undefined)} />
            ) : (
              <p className="text-sm text-muted-foreground">Save the campaign first.</p>
            ))}

          {stepKey === "review" && (
            <ReviewStep
              values={values}
              advertisers={advertisers}
              agreement={selectedAgreement}
              placements={placements}
              audiences={audiences}
              eligibility={eligibility}
              eligibilityLoading={eligibilityLoading}
              status={saved?.campaign_status}
              onRefresh={() => saved && loadEligibility(saved.id)}
            />
          )}

          {stepKey === "submit" && saved && (
            <div className="space-y-3">
              <p className="text-sm">
                <strong>{saved.campaign_name}</strong> is saved as <StatusBadge status={saved.campaign_status} />.
              </p>
              {canSubmit ? (
                <p className="text-sm text-muted-foreground">
                  Submit it for approval when the creatives are ready. You can also keep it as a draft and submit later from the campaign page.
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">This campaign is past the draft stage; manage it from the campaign page.</p>
              )}
              <div className="flex flex-wrap gap-2">
                {canSubmit && (
                  <Button onClick={submitForApproval} disabled={submitting}>
                    {submitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                    Submit for approval
                  </Button>
                )}
                <Button variant="outline" onClick={() => router.push(`/admin/ads/campaigns/${saved.id}`)} disabled={submitting}>
                  {canSubmit ? "Keep as draft" : "Open campaign"}
                </Button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
            <Button variant="outline" onClick={() => goTo(step - 1)} disabled={step === 0 || saving}>
              <ChevronLeft className="mr-1 h-4 w-4" />
              Back
            </Button>
            <div className="flex gap-2">
              {isEdit && step <= LAST_FORM_STEP && (
                <Button variant="outline" onClick={saveAndClose} disabled={saving}>
                  <Save className="mr-1.5 h-4 w-4" />
                  Save and close
                </Button>
              )}
              {step < WIZARD_STEPS.length - 1 && (
                <Button onClick={() => goTo(step + 1)} disabled={saving}>
                  {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {step === LAST_FORM_STEP && (dirty || !saved) ? "Save draft and continue" : "Next"}
                  <ChevronRight className="ml-1 h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function TargetingStep({
  values,
  audiences,
  onChange,
}: {
  values: CampaignFormValues;
  audiences: AudienceOptions;
  onChange: (rules: CampaignFormValues["targeting"]) => void;
}) {
  const [ruleType, setRuleType] = useState<TargetRuleType>("category");
  const [value, setValue] = useState("");
  const [mode, setMode] = useState<TargetMode>("include");

  const options: { value: string; label: string }[] =
    ruleType === "audience"
      ? audiences.audiences
      : ruleType === "department"
        ? audiences.departments.map((d) => ({ value: String(d.id), label: d.name }))
        : audiences.categories.map((c) => ({ value: c.slug || String(c.id), label: c.name }));

  const add = () => {
    if (!value) return;
    if (values.targeting.some((r) => r.rule_type === ruleType && r.value === value && r.mode === mode)) return;
    onChange([...values.targeting, { rule_type: ruleType, value, mode }]);
    setValue("");
  };

  const preset = (keyword: "exit" | "gat") => {
    const next = presetCategoryRules(audiences.categories, keyword, values.targeting);
    if (next.length === values.targeting.length) {
      toast.info(
        audiences.categories.some((c) => c.slug?.toLowerCase().includes(keyword))
          ? "That preset is already added."
          : "No matching exam category was found.",
      );
    }
    onChange(next);
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        With no rules the campaign shows to everyone eligible. Premium users never see ads.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" onClick={() => preset("exit")}>
          Exit Exam students
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => preset("gat")}>
          GAT students
        </Button>
      </div>
      <div className="grid gap-2 rounded-md border p-3 md:grid-cols-[150px_1fr_130px_auto]">
        <NativeSelect
          aria-label="Rule type"
          value={ruleType}
          onChange={(e) => {
            setRuleType(e.target.value as TargetRuleType);
            setValue("");
          }}
        >
          <option value="audience">Audience</option>
          <option value="department">Department</option>
          <option value="category">Exam category</option>
        </NativeSelect>
        <NativeSelect aria-label="Rule value" value={value} onChange={(e) => setValue(e.target.value)}>
          <option value="">Choose…</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect aria-label="Rule mode" value={mode} onChange={(e) => setMode(e.target.value as TargetMode)}>
          <option value="include">Include</option>
          <option value="exclude">Exclude</option>
        </NativeSelect>
        <Button type="button" onClick={add} disabled={!value}>
          <Plus className="mr-1 h-4 w-4" />
          Add rule
        </Button>
      </div>
      {values.targeting.length === 0 ? (
        <p className="text-sm text-muted-foreground">No targeting rules.</p>
      ) : (
        <ul className="space-y-1.5">
          {values.targeting.map((r, i) => (
            <li key={`${r.rule_type}-${r.value}-${r.mode}`} className="flex items-center justify-between rounded-md border px-3 py-1.5 text-sm">
              <span>
                <span className={r.mode === "include" ? "font-medium text-emerald-700" : "font-medium text-red-700"}>
                  {r.mode === "include" ? "Include" : "Exclude"}
                </span>{" "}
                {humanize(r.rule_type)}: {ruleLabel(r, audiences)}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                aria-label="Remove rule"
                onClick={() => onChange(values.targeting.filter((_, j) => j !== i))}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ReviewStep({
  values,
  advertisers,
  agreement,
  placements,
  audiences,
  eligibility,
  eligibilityLoading,
  status,
  onRefresh,
}: {
  values: CampaignFormValues;
  advertisers: Advertiser[];
  agreement: Agreement | null;
  placements: Placement[];
  audiences: AudienceOptions;
  eligibility: Eligibility | null;
  eligibilityLoading: boolean;
  status?: string | null;
  onRefresh: () => void;
}) {
  const advertiser = advertisers.find((a) => String(a.id) === values.advertiser_id);
  const placementName = (key: string) => placements.find((p) => p.placement_key === key)?.placement_name ?? key;
  const rows: [string, React.ReactNode][] = [
    ["Advertiser", advertiser?.company_name ?? "—"],
    [
      "Agreement",
      values.use_exception ? `Exception: ${values.agreement_exception_reason}` : agreement ? `${agreement.agreement_number} · ${agreement.title}` : "—",
    ],
    ["Name", values.campaign_name],
    ["Type", humanize(values.campaign_type)],
    ["Priority", values.priority],
    ["Delivery", values.delivery_mode === "even" ? "Even" : "As fast as possible"],
    ["Channels", values.channels.map(humanize).join(", ")],
    ["Placements", values.placements.map((p) => `${placementName(p.placement_key)} (${humanize(p.channel)})`).join(", ") || "—"],
    [
      "Targeting",
      values.targeting.length
        ? values.targeting.map((r) => `${r.mode === "include" ? "Include" : "Exclude"} ${ruleLabel(r, audiences)}`).join("; ")
        : "Everyone eligible",
    ],
    ["Schedule", `${formatDateTime(fromLocalInput(values.start_at))} – ${formatDateTime(fromLocalInput(values.end_at))}`],
    [
      "Limits",
      [
        values.frequency_cap_daily && `${values.frequency_cap_daily}/viewer/day`,
        values.frequency_cap_total && `${values.frequency_cap_total}/viewer total`,
        values.cooldown_seconds && `${values.cooldown_seconds}s cooldown`,
        values.daily_limit && `${values.daily_limit} impressions/day`,
        values.total_impression_target && `target ${values.total_impression_target} impressions`,
        values.total_click_target && `target ${values.total_click_target} clicks`,
      ]
        .filter(Boolean)
        .join(", ") || "Placement defaults",
    ],
  ];
  return (
    <div className="space-y-5">
      <dl className="divide-y rounded-md border">
        {rows.map(([label, v]) => (
          <div key={label} className="grid gap-1 px-3 py-2 text-sm sm:grid-cols-[160px_1fr]">
            <dt className="text-slate-500">{label}</dt>
            <dd className="break-words">{v}</dd>
          </div>
        ))}
      </dl>
      <div>
        <div className="mb-2 flex items-center justify-between">
          <p className="text-sm font-medium">Eligibility</p>
          <Button size="sm" variant="ghost" onClick={onRefresh} disabled={eligibilityLoading}>
            {eligibilityLoading && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
            Check again
          </Button>
        </div>
        <EligibilityList eligibility={eligibility} loading={eligibilityLoading} status={status} />
      </div>
    </div>
  );
}

/** Headline for a passing eligibility check, by campaign status. */
export function eligibleMessage(status?: string | null): string {
  switch (status) {
    case "running":
      return "Running: all requirements are met.";
    case "scheduled":
      return "All requirements are met. It starts at its scheduled time.";
    case "paused":
      return "All requirements are met. Resume to start serving again.";
    case "approved":
      return "Approved and ready. Activate it to start serving.";
    default:
      return "Ready to run once approved and activated.";
  }
}

export function EligibilityList({
  eligibility,
  loading,
  status,
}: {
  eligibility: Eligibility | null;
  loading?: boolean;
  status?: string | null;
}) {
  if (loading && !eligibility) return <LoadingState label="Checking eligibility…" />;
  if (!eligibility) return <p className="text-sm text-muted-foreground">Eligibility could not be checked.</p>;
  return (
    <div className="space-y-2">
      <p className={`text-sm font-medium ${eligibility.eligible ? "text-emerald-700" : "text-amber-700"}`}>
        {eligibility.eligible ? eligibleMessage(status) : "Not ready yet. Resolve the items below."}
      </p>
      <ul className="space-y-1.5">
        {eligibility.checks.map((c) => (
          <li key={c.key} className="flex items-start gap-2 text-sm">
            {c.passed ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-label="Passed" />
            ) : (
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-label="Not passed" />
            )}
            <span>
              {c.label}
              {c.detail && <span className="block text-xs text-muted-foreground">{c.detail}</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
