"use client";

// Responsive contract: a Card panel at full column width; heading, one line of context, the
// editable message (full width) and the Post button. Nothing side by side, so it holds at 390.

import { useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { TextArea } from "@astryxdesign/core/TextArea";
import { Card } from "@astryxdesign/core/Card";
import { useToast } from "@astryxdesign/core/Toast";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { Share2 } from "lucide-react";
import { format } from "date-fns";

interface FacebookPostButtonProps {
  bookingId: string;
  guestName: string;
  checkIn: string;
  checkOut: string;
  unitName: string;
}

export default function FacebookPostButton({ bookingId, checkIn, checkOut, unitName }: FacebookPostButtonProps) {
  const defaultMessage = `New booking confirmed!\n\nUnit: ${unitName}\nCheck-in: ${format(new Date(checkIn), "MMM d, yyyy")}\nCheck-out: ${format(new Date(checkOut), "MMM d, yyyy")}\n\nThank you for choosing our residence! 🏠`;

  const [message, setMessage] = useState(defaultMessage);
  const [posting, setPosting] = useState(false);
  const showToast = useToast();

  async function handlePost() {
    setPosting(true);
    try {
      const res = await fetch("/api/facebook/post", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId, message, postType: "new_booking" }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast({
          body: typeof data.error === "string" ? data.error : "Failed to post to Facebook",
          type: "error",
        });
        return;
      }

      showToast({ body: "Posted to Facebook successfully" });
    } catch {
      showToast({ body: "Failed to post to Facebook", type: "error" });
    } finally {
      setPosting(false);
    }
  }

  return (
    <Card>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <Heading level={2}>Post to Facebook</Heading>
          <Text color="secondary" display="block">
            Share this booking on the residence&apos;s Facebook page. Edit the message first if needed.
          </Text>
        </div>
        <TextArea
          label="Facebook post message"
          isLabelHidden
          rows={6}
          width="100%"
          value={message}
          onChange={setMessage}
        />
        <div>
          <Button
            label={posting ? "Posting…" : "Post to Facebook"}
            variant="primary"
            icon={<Share2 className="h-4 w-4" />}
            onClick={handlePost}
            isDisabled={posting}
          />
        </div>
      </div>
    </Card>
  );
}
