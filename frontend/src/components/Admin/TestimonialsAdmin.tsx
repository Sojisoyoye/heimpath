import { useState } from "react"

import { formatDate } from "@/common/utils/formatters"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  type TestimonialState,
  useAdminTestimonials,
  useDeleteTestimonial,
  useSetTestimonialApproval,
} from "@/hooks/queries/useBetaProgramQueries"

/******************************************************************************
                              Components
******************************************************************************/

/** Review submitted testimonials: approve to publish, unpublish or delete. */
function TestimonialsAdmin() {
  const [state, setState] = useState<TestimonialState>("pending")
  const { data: rows, isLoading } = useAdminTestimonials(state)
  const setApproval = useSetTestimonialApproval()
  const remove = useDeleteTestimonial()

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {(["pending", "approved", "all"] as const).map((value) => (
          <Button
            key={value}
            size="sm"
            variant={state === value ? "default" : "outline"}
            onClick={() => setState(value)}
          >
            {value[0].toUpperCase() + value.slice(1)}
          </Button>
        ))}
      </div>
      {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
      {rows?.length === 0 && (
        <p className="text-sm text-muted-foreground">Nothing here yet.</p>
      )}
      {rows?.map((row) => (
        <Card key={row.id}>
          <CardContent className="space-y-3 pt-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium">{row.display_name}</span>
              {row.city && (
                <span className="text-sm text-muted-foreground">
                  {row.city}
                </span>
              )}
              <Badge variant={row.is_approved ? "secondary" : "outline"}>
                {row.is_approved ? "Published" : "Pending"}
              </Badge>
              <span className="text-xs text-muted-foreground">
                Submitted {formatDate(row.created_at)}
              </span>
            </div>
            <p className="text-sm">&ldquo;{row.quote}&rdquo;</p>
            <p className="text-xs text-muted-foreground">
              Consent given {formatDate(row.consent_at)}: {row.consent_text}
            </p>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant={row.is_approved ? "outline" : "default"}
                disabled={setApproval.isPending}
                onClick={() =>
                  setApproval.mutate({
                    id: row.id,
                    isApproved: !row.is_approved,
                  })
                }
              >
                {row.is_approved ? "Unpublish" : "Approve and publish"}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={remove.isPending}
                onClick={() => remove.mutate(row.id)}
              >
                Delete
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default TestimonialsAdmin
