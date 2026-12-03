import { Card, CardDescription, CardHeader } from '@/shared/components/ui/card'

function ModulePlaceholder({ title, description }) {
  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <h1 className="text-2xl leading-none font-semibold">{title}</h1>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
    </Card>
  )
}

export { ModulePlaceholder }
