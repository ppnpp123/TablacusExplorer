// Path Configuration Options
// This runs in the options dialog context

// Load the HTML content (which contains the embedded script)
const src = await ReadTextFile("addons\\" + Addon_Id + "\\options.html");
await SetTabContents(0, "General", src);
