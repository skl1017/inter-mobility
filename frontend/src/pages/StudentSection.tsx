type StudentSectionProps = {
  title: string
  description: string
  step: string
}

function StudentSection({ title, description, step }: StudentSectionProps) {
  return (
    <section className="page-section">
      <p className="eyebrow">Étape {step}</p>
      <h1>{title}</h1>
      <p className="page-intro">{description}</p>
    </section>
  )
}

export default StudentSection
