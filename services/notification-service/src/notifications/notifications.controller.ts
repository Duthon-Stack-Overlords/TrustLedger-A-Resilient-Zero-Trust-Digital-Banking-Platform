import { Controller, Get, Query } from "@nestjs/common";
import { NotificationsService } from "./notifications.service";

// No auth guard here (unlike account-service): this endpoint exists only to
// verify the Kafka consume-and-persist pipeline during local/demo use, it is
// not a customer-facing API yet. Revisit before this service is exposed
// through Kong.
@Controller("notifications")
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(@Query("ownerSub") ownerSub: string) {
    return this.notifications.listForOwner(ownerSub);
  }
}
