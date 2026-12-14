import { SectionCard } from '@/features/users/RoleScopeSections.jsx'

// STATIC: the backend has no employee or HR endpoints, so a user cannot be linked to an
// employee. The section keeps the design's layout. "Create without employee record" is the
// honest state (nothing is linked), and the link option cannot be selected.
export default function EmployeeSection() {
  return (
    <SectionCard
      title="Employee association"
      subtitle="Link this account to an employee, or create it without an employee record."
    >
      <div className="flex flex-wrap gap-6">
        <label className="flex items-center gap-2">
          <input type="radio" name="employee-link" checked readOnly aria-disabled="true" />
          Create without employee record
        </label>
        <label className="flex items-center gap-2">
          <input
            type="radio"
            name="employee-link"
            checked={false}
            readOnly
            aria-disabled="true"
            onClick={(event) => event.preventDefault()}
          />
          Link to an existing employee
        </label>
      </div>
    </SectionCard>
  )
}
