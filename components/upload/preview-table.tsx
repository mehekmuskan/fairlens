import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { cn } from '@/lib/utils'

export function PreviewTable({
  columns,
  rows,
  highlighted,
}: {
  columns: string[]
  rows: Record<string, string>[]
  highlighted: Record<string, string>
}) {
  return (
    <div className="max-h-96 overflow-auto rounded-lg border">
      <Table>
        <TableHeader className="sticky top-0 bg-muted">
          <TableRow>
            {columns.map((column) => (
              <TableHead key={column} className={cn('font-mono text-xs', highlighted[column] && 'bg-accent text-accent-foreground')}>
                <span className="flex flex-col py-1">
                  {column}
                  {highlighted[column] ? (
                    <span className="font-sans text-[11px] font-normal">{highlighted[column]}</span>
                  ) : null}
                </span>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row, index) => (
            <TableRow key={index}>
              {columns.map((column) => (
                <TableCell key={column} className={cn('font-mono text-xs', highlighted[column] && 'bg-accent/40')}>
                  {row[column] ?? ''}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
