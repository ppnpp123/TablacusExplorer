// Path Configuration Addon
var Addon_Id = "pathconfig";
var item = GetAddonElement(Addon_Id);

if (window.Addon == 1) {
	// Configuration storage
	var pathConfig = {};
	// Flag to prevent recursive ApplyPathConfig calls
	var isApplyingConfig = false;
	// Debounce timer for ApplyPathConfig
	var applyConfigTimer = null;

	// Get configuration for a specific drive
	function GetDriveConfig(driveLetter) {
		var drive = driveLetter.toUpperCase();
		if (!pathConfig[drive]) {
			pathConfig[drive] = { separator: "\\", omit: false, virtualPath: "" };
		}
		return pathConfig[drive];
	}

	// Load configuration from XML
	function LoadPathConfig() {
		try {
			var xml = "";

			// Only read from XML file - don't try to access te.Data properties
			try {
				if (typeof te !== 'undefined' && te.Data && te.Data.DataFolder) {
					var configPath = BuildPath(te.Data.DataFolder, "config\\pathconfig.xml");
					var xmlText = ReadTextFile(configPath);
					if (xmlText && typeof xmlText === 'string') {
						// Extract content from <PathConfig> tags
						var match = xmlText.match(/<PathConfig>([\s\S]*?)<\/PathConfig>/);
						if (match) {
							xml = match[1];
						}
					}
				}
			} catch (e1) {
				// File read failed - just use empty config
			}

			if (xml) {
				var driveMatches = xml.match(/drive\s+letter="([A-Za-z])"[^>]*\/>/g);
				if (driveMatches) {
					for (var i = 0; i < driveMatches.length; i++) {
						var match = driveMatches[i];
						var letter = match.match(/letter="([A-Za-z])"/);
						var separator = match.match(/separator="([^"]*)"/);
						var omit = match.match(/omit="([01])"/);
						var vpath = match.match(/virtualPath="([^"]*)"/);

						if (letter) {
							var drive = letter[1].toUpperCase();
							pathConfig[drive] = {
								separator: separator ? separator[1] : "\\",
								omit: omit ? omit[1] === "1" : false,
								virtualPath: vpath ? vpath[1] : ""
							};
						}
					}
				}
			}
		} catch (e) { }
	}

	// Save configuration
	function SavePathConfig() {
		try {
			var xml = "";
			for (var drive in pathConfig) {
				if (pathConfig.hasOwnProperty(drive)) {
					var cfg = pathConfig[drive];
					// Only save drives with custom configurations
					if (cfg.separator !== "\\" || cfg.omit || cfg.virtualPath) {
						xml += '<drive letter="' + drive + '" separator="' + cfg.separator + '" omit="' + (cfg.omit ? '1' : '0') + '"';
						if (cfg.virtualPath) {
							xml += ' virtualPath="' + cfg.virtualPath + '"';
						}
						xml += '/>';
					}
				}
			}
			// Don't store anywhere - just return the XML
			// AddressBar will read directly from the file
			return xml;
		} catch (e) {
			return "";
		}
	}

	// Sync configuration to te.Data
	function SyncPathConfig() {
		// Do nothing - we only use files now
	}

	// Apply path configuration to a ShellBrowser (FV)
	function ApplyPathConfig(FV) {
		if (!FV || isApplyingConfig) return;

		isApplyingConfig = true;

		try {
			var FolderItem = FV.FolderItem;
			if (!FolderItem) {
				isApplyingConfig = false;
				return;
			}

			var path = FolderItem.Path;
			if (!path) {
				isApplyingConfig = false;
				return;
			}

			var driveMatch = path.match(/^([A-Za-z]):/);
			if (!driveMatch) {
				isApplyingConfig = false;
				return;
			}

			var drive = driveMatch[1].toUpperCase();
			var cfg = GetDriveConfig(drive);

			// Debug: log configuration being applied
			// window.console && console.log("Applying path config for " + drive + ": " + JSON.stringify(cfg));

			// Clear existing path matches first
			if (typeof FV.ClearPathMatch === "function") {
				try {
					FV.ClearPathMatch();
				} catch (e) {
					// ClearPathMatch might not be available or failed
				}
			}

			// Set path separator via method call (more reliable than property)
			// NOTE: Don't change PathSeparator as it may break AddressBar parsing
			// Custom separators should only be used for display purposes
			// if (cfg.separator && cfg.separator !== "\\" && typeof FV.PathSeparator !== "undefined") {
			// 	try {
			// 		FV.PathSeparator = cfg.separator;
			// 	} catch (e) {
			// 		// PathSeparator property access failed
			// 	}
			// }

			// Set path match for virtual path (drive letter omission)
			if (cfg.omit && cfg.virtualPath && typeof FV.SetPathMatch === "function") {
				try {
					FV.SetPathMatch(cfg.virtualPath, drive + ":");
				} catch (e) {
					// SetPathMatch failed
				}
			}
		} catch (e) {
			// Main catch block - log error if console available
			if (window.console && console.log) {
				console.log("ApplyPathConfig error: " + (e.message || e));
			}
		} finally {
			isApplyingConfig = false;
		}
	}

	// Load configuration
	LoadPathConfig();

	// Don't sync to te.Data - we only use files

	// Periodically check for configuration changes from options dialog
	setInterval(function() {
		try {
			var xml = "";

			// Read from XML file
			try {
				if (typeof te !== 'undefined' && te.Data && te.Data.DataFolder) {
					var configPath = BuildPath(te.Data.DataFolder, "config\\pathconfig.xml");
					var xmlText = ReadTextFile(configPath);
					if (xmlText && typeof xmlText === 'string') {
						var match = xmlText.match(/<PathConfig>([\s\S]*?)<\/PathConfig>/);
						if (match) {
							xml = match[1];
						}
					}
				}
			} catch (e1) {
				// File read failed
			}

			var currentXml = SavePathConfig();
			
			// Ensure both are strings before comparison
			if (typeof xml !== 'string') xml = "";
			if (typeof currentXml !== 'string') currentXml = "";

			// Normalize XML for comparison (remove extra whitespace)
			var normalizeXml = function(str) {
				if (typeof str !== 'string') return "";
				return str.replace(/\s+/g, ' ').trim();
			};

			if (normalizeXml(xml) !== normalizeXml(currentXml)) {
				if (window.console && console.log) {
					console.log("PathConfig: Configuration changed!");
					console.log("Old: " + (typeof currentXml === 'string' ? currentXml : "(not a string: " + typeof currentXml + ")"));
					console.log("New: " + (typeof xml === 'string' ? xml : "(not a string: " + typeof xml + ")"));
				}

				// Configuration has changed, reload it
				LoadPathConfig();
				// Don't sync - we only use files

				if (window.console && console.log) {
					console.log("PathConfig: Configuration reloaded, will take effect on next navigation");
				}
			}
		} catch (e) {
			if (window.console && console.log) {
				console.log("PathConfig interval error: " + (e.message || e));
			}
		}
	}, 1000);

	// Apply path configuration when view changes (with debouncing)
	AddEvent("ChangeView1", function(FV) {
		if (applyConfigTimer) {
			clearTimeout(applyConfigTimer);
		}
		applyConfigTimer = setTimeout(function() {
			ApplyPathConfig(FV);
		}, 50);
	});

	// Save configuration on exit
	AddEvent("Close", async function () {
		var xmlStr = SavePathConfig();
		if (xmlStr) {
			try {
				// Create XML document
				var xmlDoc = null;
				if (window.DOMParser) {
					xmlDoc = new DOMParser().parseFromString('<PathConfig>' + xmlStr + '</PathConfig>', 'text/xml');
				} else if (window.ActiveXObject) {
					xmlDoc = new ActiveXObject('Microsoft.XMLDOM');
					xmlDoc.async = false;
					xmlDoc.loadXML('<PathConfig>' + xmlStr + '</PathConfig>');
				}

				if (xmlDoc && typeof SaveXmlExUI === 'function') {
					await SaveXmlExUI("pathconfig.xml", xmlDoc);
				}
			} catch (e) {
				// Save failed, ignore
			}
		}
	});

	// Export functions for options page
	AddTypeEx("Sync", "PathConfig", {
		GetDriveConfig: GetDriveConfig,
		SavePathConfig: SavePathConfig,
		ApplyPathConfig: ApplyPathConfig,
		PathConfig: pathConfig
	});
} else {
	// Options page - load options.html with embedded script
	var s = ReadTextFile("addons\\" + Addon_Id + "\\options.html");
	SetTabContents(0, "General", s);
}
