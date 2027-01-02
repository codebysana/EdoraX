import { createOrganizationAction } from "@/server/actions/admin/organizations";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AdminActionForm } from "@/components/admin/admin-action-form";
import {
  AdminBackLink,
  AdminPageHeader,
  AdminPanel,
} from "@/components/admin/admin-ui";

export default function NewOrganizationPage() {
  return (
    <div className="space-y-6 sm:space-y-8">
      <AdminBackLink href="/admin/organizations">← Back to organizations</AdminBackLink>

      <AdminPageHeader
        eyebrow="Tenants"
        title="New organization"
        description="A default API credential pair is created automatically. You will see the secret once after creation."
      />

      <AdminPanel className="max-w-xl">
        <AdminActionForm
          action={createOrganizationAction}
          submitLabel="Create organization"
          pendingLabel="Creating…"
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <Label htmlFor="name">Display name</Label>
            <Input
              id="name"
              name="name"
              required
              minLength={2}
              placeholder="Acme Learning"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="slug">Slug (optional)</Label>
            <Input id="slug" name="slug" placeholder="acme-learning" />
            <p className="text-xs text-muted-foreground">
              Used in URLs and logs. Generated from the name if empty.
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="type">Organization type</Label>
            <select id="type" name="type" defaultValue="COMPANY" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
              <option value="COMPANY">Company: internal training, per seat</option>
              <option value="EDUCATION">Education: teaches its own students, can sell (b2b2c)</option>
            </select>
            <p className="text-xs text-muted-foreground">Company is the default and keeps everything internal. Use Education for a school, university, academy or instructor-led program that sells courses or teaches its own students. You can change this later.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="adminEmail">First organization admin email</Label>
            <Input id="adminEmail" name="adminEmail" type="email" required placeholder="owner@company.com" aria-describedby="adminEmail-hint" />
            <p id="adminEmail-hint" className="text-xs text-muted-foreground">This person must already have an Edorax account. They join as the organization&apos;s admin: they can invite people, manage roles and run classes.</p>
          </div>
        </AdminActionForm>
      </AdminPanel>
    </div>
  );
}
