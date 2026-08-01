import { Controller, Get, MessageEvent, Sse, UseGuards } from "@nestjs/common";
import { map, Observable } from "rxjs";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import type { AuthenticatedUser } from "../auth/jwt.strategy";
import { NotificationsService } from "./notifications.service";

// ownerSub now comes from the verified JWT (never a client-supplied query
// param) — this is the first customer-facing route on this service, so it's
// guarded the same way account-service guards its own routes.
@UseGuards(JwtAuthGuard)
@Controller("notifications")
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.notifications.listForOwner(user.sub);
  }

  // Real-time push for the frontend notification bell. Reached only via the
  // web app's server-side BFF proxy (browsers' EventSource can't send an
  // Authorization header), which forwards the user's bearer token here.
  @Sse("stream")
  stream(@CurrentUser() user: AuthenticatedUser): Observable<MessageEvent> {
    return this.notifications.streamForOwner(user.sub).pipe(
      map((notification) => ({ data: notification })),
    );
  }
}
