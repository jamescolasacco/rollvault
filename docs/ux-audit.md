# RollVault design decisions

| Decision | Basis | How to check it |
| --- | --- | --- |
| Show one clear signup action and an actual five-frame example, with a short explanation of what a roll stores. | [Nielsen Norman Group's web-reading study](https://www.nngroup.com/articles/how-users-read-on-the-web/) supports concise, scannable, objective text. | At phone and desktop widths, visitors can inspect a real gallery without creating an account. |
| Use the same filmstrip and photography in the demo as in published rolls, with a restrained typographic system. | [Anthropic's frontend design guidance](https://claude.com/resources/articles/improving-frontend-design-through-skills) is practitioner guidance about generic generated designs, not controlled UX research. | The preview is interactive and uses real images. No invented social proof or ornamental loading animation. |
| Give frame reordering explicit Earlier and Later controls alongside dragging. | [WCAG 2.2, Dragging Movements](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html) calls for a single-pointer alternative when dragging is not essential. | Move a frame with a click or keyboard and reload to verify the order persisted. |
| Keep current email usable until its replacement is explicitly confirmed. | An account owner should be able to recover from a typo; opening a link, including by a mail scanner, should not authorize an account mutation. | Check the old address before confirmation, recovery afterward, and replay of an already-used reset link. |

These decisions do not establish a conversion lift or certify accessibility. Validate with photographers using their own scans and assistive technology, especially at high zoom and on touch screens.
