import * as React from "react";
import { cn } from "@/lib/utils";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Textarea, type TextareaProps } from "@/components/ui/textarea";
import { motion, AnimatePresence } from "framer-motion";
import { CornerUpLeft, X } from "lucide-react";

// Interface for individual file props
interface FileAttachment {
  id: string | number;
  name: string;
  icon: React.ReactNode;
}

// Main component props interface
interface AdvancedChatInputProps extends React.HTMLAttributes<HTMLDivElement> {
  textareaProps?: TextareaProps;
  sendButtonProps?: ButtonProps;
  files?: FileAttachment[];
  onFileRemove?: (id: string | number) => void;
  onSend?: () => void;
  actionIcons?: React.ReactNode[];
}

const AdvancedChatInput = React.forwardRef<HTMLDivElement, AdvancedChatInputProps>(
  (
    {
      className,
      textareaProps,
      sendButtonProps,
      files = [],
      onFileRemove,
      onSend,
      actionIcons = [],
      ...props
    },
    ref
  ) => {
    const textareaRef = React.useRef<HTMLTextAreaElement>(null);
    const hasValue = !!textareaProps?.value;
    const hasFiles = files.length > 0;

    // Auto-resize textarea height up to ~7 lines (200px)
    React.useEffect(() => {
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
        const scrollHeight = textareaRef.current.scrollHeight;
        // 200px is roughly 7 lines at 16px text with 1.5 line-height + 32px padding
        textareaRef.current.style.height = `${Math.min(scrollHeight, 200)}px`;
        textareaRef.current.style.overflowY = scrollHeight > 200 ? "auto" : "hidden";
      }
    }, [textareaProps?.value]);

    return (
      <div
        ref={ref}
        className={cn(
          "flex w-full flex-col rounded-xl border bg-card p-4 text-card-foreground shadow-sm",
          className
        )}
        {...props}
      >
        {/* Attached Files Section */}
        <AnimatePresence>
          {hasFiles && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="mb-2 flex flex-wrap gap-2"
            >
              {files.map((file) => (
                <motion.div
                  key={file.id}
                  layout
                  initial={{ opacity: 0, scale: 0.5 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.5 }}
                  transition={{ duration: 0.2 }}
                  className="flex items-center gap-2 rounded-md border bg-background px-2 py-1 text-sm"
                >
                  {file.icon}
                  <span>{file.name}</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-5 w-5"
                    onClick={() => onFileRemove?.(file.id)}
                    aria-label={`Remove file ${file.name}`}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </motion.div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Input Area */}
        <div className="relative flex w-full items-end">
          <Textarea
            ref={textareaRef}
            rows={1}
            {...textareaProps}
            className={cn(
              "min-h-[40px] w-full resize-none border-none bg-transparent shadow-none focus-visible:ring-0 text-base",
              textareaProps?.className
            )}
            style={{ padding: '16px', lineHeight: '1.5' }}
          />
        </div>

        {/* Actions and Send Button */}
        <div className="mt-2 flex items-center justify-between">
          <div className="flex items-center gap-1">
            {actionIcons.map((icon, index) => (
              <React.Fragment key={index}>{icon}</React.Fragment>
            ))}
          </div>

          <motion.div
            key={hasValue || hasFiles ? "active" : "inactive"}
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.5, opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <Button
              size="icon"
              disabled={!hasValue && !hasFiles}
              onClick={onSend}
              {...sendButtonProps}
              className={cn("rounded-full", sendButtonProps?.className)}
            >
              <CornerUpLeft className="h-4 w-4" />
              <span className="sr-only">Send</span>
            </Button>
          </motion.div>
        </div>
      </div>
    );
  }
);

AdvancedChatInput.displayName = "AdvancedChatInput";

export { AdvancedChatInput, type FileAttachment };
