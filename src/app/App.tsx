import { BrowserRouter } from 'react-router'
import { Button, Card, Page, PageHeader, Stat } from '@/components/ui'

export default function App() {
  return (
    <BrowserRouter>
      <Page>
        <PageHeader title={<>Your <span className="text-gradient">floor</span></>} subtitle="Design system preview" />
        <Card className="grid grid-cols-3 gap-4">
          <Stat label="Minutes" value={42} />
          <Stat label="Longest hold" value={8} unit="s" />
          <Stat label="Streak" value={5} unit="days" />
        </Card>
        <Button className="mt-6" block size="lg">Begin</Button>
      </Page>
    </BrowserRouter>
  )
}
