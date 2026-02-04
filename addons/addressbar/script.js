const Addon_Id = "addressbar";
const Default = "ToolBar2Center";
const item = GetAddonElement(Addon_Id);
if (!item.getAttribute("Set")) {
	item.setAttribute("Menu", "Edit");
	item.setAttribute("MenuPos", -1);

	item.setAttribute("KeyExec", 1);
	item.setAttribute("KeyOn", "All");
	item.setAttribute("Key", "Alt+D");
}

if (window.Addon == 1) {
	Addons.AddressBar = {
		Item: null,
		bLoop: false,
		nLevel: 0,
		bClose: false,
		XP: item.getAttribute("XP"),
		nPos: 0,
		nWidth: 0,

		// Configuration from Addon Settings
		SlashDrives: (item.getAttribute("SlashDrives") || "").toUpperCase(),
		OmitDrive: (item.getAttribute("OmitDrive") || "").toUpperCase(),
		VirtualRoot: item.getAttribute("VirtualRoot") || "",

		GetSeparator: function (path) {
			if (path && /^[A-Z]:/i.test(path)) {
				const drive = path.substring(0, 1).toUpperCase();
				if (Addons.AddressBar.SlashDrives.indexOf(drive) !== -1) {
					return "/";
				}
			}
			return "\\";
		},

		KeyDown: function (ev, o) {
			if (ev.keyCode ? ev.keyCode == VK_RETURN : /^Enter/i.test(ev.key)) {
				setTimeout(async function (o, str) {
					let uri = str.trim();

					// Handle Virtual Root Mapping
					if (Addons.AddressBar.VirtualRoot && Addons.AddressBar.OmitDrive) {
						if (uri.indexOf(Addons.AddressBar.VirtualRoot) === 0) {
							let subPath = uri.substring(Addons.AddressBar.VirtualRoot.length);
							subPath = subPath.replace(/^[\\\/]+/, "");
							uri = Addons.AddressBar.OmitDrive + ":\\" + subPath;
						}
					}

					// Convert forward slashes to backslashes for Windows paths
					uri = uri.replace(/\//g, "\\");

					if (await fso.FileExists(uri)) {
						let pos = uri.lastIndexOf("\\");
						uri = uri.slice(0, pos)
					}

					if (await fso.FolderExists(uri)) {
						Navigate(uri, SBSP_NEWBROWSER);
					} else if (uri == o.value) {
						const pt = await GetPosEx(o, 9);
						$.Input = uri;
						if (await ExecMenu(await te.Ctrl(CTRL_WB), "Alias", pt, 2) != S_OK) {
							NavigateFV(await te.Ctrl(CTRL_FV), uri, await GetNavigateFlags(), true);
						}
					}
				}, 99, o, o.value);
			}
			return true;
		},

		Resize: async function () {
			Addons.AddressBar.tid = setTimeout(Addons.AddressBar.Arrange, 500);
		},

		Arrange: async function () {
			clearTimeout(Addons.AddressBar.tid);
			if (!Addons.AddressBar.FolderItem) return;

			try {
				const o = document.getElementById("breadcrumbbuttons");
				const oAddr = document.F && document.F.addressbar;
				const oImg = document.getElementById("addr_img");
				const oPopup = document.getElementById("addressbarselect");

				if (!o || !oAddr || !oImg || !oPopup) {
					Addons.AddressBar.tid = setTimeout(Addons.AddressBar.Arrange, 500);
					return;
				}

				const height = oAddr.offsetHeight - 11;
				const width = oAddr.offsetWidth - oImg.offsetWidth + oPopup.offsetWidth - 2;
				oImg.style.top = Math.abs(oAddr.offsetHeight - oImg.offsetHeight) / 2 + "px";

				if (Addons.AddressBar.XP) {
					oAddr.style.color = "";
				} else {
					const arHTML = [];
					o.style.height = "auto";
					const Items = Addons.AddressBar.SplitPathItems;

					if (!Items || !Array.isArray(Items) || Items.length === 0) {
						try {
							const name = GetFolderItemName(Addons.AddressBar.FolderItem);
							arHTML.unshift('<span id="addressbar0_" class="button" style="line-height: ' + height + 'px" onmouseover="MouseOver(this)" onmouseout="MouseOut()">' + EncodeSC(name) + '</span>');
							o.innerHTML = arHTML.join("");
							o.style.width = (oAddr.offsetWidth - 2) + "px";
						} catch (e) { o.innerHTML = ""; }
						return;
					}

					o.style.width = "auto";
					let bEmpty = true, n;
					o.innerHTML = "";

					const nextBtn = (typeof BUTTONS !== "undefined" && BUTTONS.next) ? BUTTONS.next : ">";
					const parentBtn = (typeof BUTTONS !== "undefined" && BUTTONS.parent) ? BUTTONS.parent : "^";

					for (n = 0; n < Items.length; ++n) {
						if (!Items[n] || typeof Items[n].name === "undefined") continue;
						let name = String(Items[n].name || "");

						if (Items[n].next) {
							arHTML.unshift('<span id="addressbar' + n + '" class="button" style="line-height: ' + height + 'px" onclick="Addons.AddressBar.Popup(' + n + ')" onmouseover="MouseOver(this)" onmouseout="MouseOut()" oncontextmenu="Addons.AddressBar.Exec(); return false;">' + nextBtn + '</span>');
							o.insertAdjacentHTML("afterbegin", arHTML[0]);
						}
						arHTML.unshift('<span id="addressbar' + n + '_" class="button" style="line-height: ' + height + 'px" onmouseover="MouseOver(this)" onmouseout="MouseOut()" oncontextmenu="Addons.AddressBar.Exec(); return false;" ondragstart="Addons.AddressBar.Drag(event,' + n + '); return false" draggable="true">' + EncodeSC(name) + '</span>');

						const nBefore = o.offsetWidth;
						o.insertAdjacentHTML("afterbegin", arHTML[0]);
						if (nBefore != o.offsetWidth && o.offsetWidth > width && n > 0) {
							arHTML.splice(0, 2);
							o.innerHTML = arHTML.join("");
							bEmpty = false;
							break;
						}
					}
					o.style.width = (oAddr.offsetWidth - 2) + "px";
					if (bEmpty) {
						if (!Addons.AddressBar.Root) {
							o.insertAdjacentHTML("afterbegin", '<span id="addressbar' + n + '" class="button" style="line-height: ' + height + 'px" onclick="Addons.AddressBar.Popup(' + n + ')" onmouseover="MouseOver(this)" onmouseout="MouseOut()">' + nextBtn + '</span>');
						}
					} else {
						o.insertAdjacentHTML("afterbegin", '<span id="addressbar' + n + '" class="button" style="line-height: ' + height + 'px" onclick="Addons.AddressBar.Popup2(this)" onmouseover="MouseOver(this)" onmouseout="MouseOut()">' + parentBtn + '</span>');
					}
					Addons.AddressBar.nLevel = n;
				}
				oPopup.style.left = (oAddr.offsetWidth - oPopup.offsetWidth - 2) + "px";
				oPopup.style.lineHeight = Math.abs(height) + "px";
			} catch (e) {
				if (o) o.innerHTML = "";
			}
		},

		Exec: async function () {
			await WebBrowser.Focus();
			if (document.F && document.F.addressbar) document.F.addressbar.focus();
		},

		Focus: function () {
			const o = document.getElementById("addressbar");
			if (!o) return;
			if (Addons.AddressBar.bClose) {
				o.blur();
			} else {
				if (o.selectionEnd == o.selectionStart) o.select();
				o.focus();
				const breadcrumb = document.getElementById("breadcrumbbuttons");
				if (breadcrumb) breadcrumb.style.display = "none";
			}
		},

		Blur: function () {
			if (!Addons.AddressBar.XP) {
				const breadcrumb = document.getElementById("breadcrumbbuttons");
				if (breadcrumb) breadcrumb.style.display = "inline-block";
				ClearAutocomplete();
				Addons.AddressBar.Arrange();
			}
		},

		Popup1: async function (ev) {
			const el = document.elementFromPoint(ev.clientX, ev.clientY);
			const res = el && /^addressbar(\d+)_$/.exec(el.id)
			if (res) {
				Addons.AddressBar.tm = new Date().getTime();
				const pt = GetPos(el, 9);
				MouseOver(el);
				const hMenu = await api.CreatePopupMenu();
				api.InsertMenu(hMenu, MAXINT, MF_BYPOSITION | MF_STRING, 1, await api.LoadString(hShell32, 33561));
				api.InsertMenu(hMenu, MAXINT, MF_BYPOSITION | MF_STRING, 2, await GetText("Copy full path"));
				api.InsertMenu(hMenu, MAXINT, MF_BYPOSITION | MF_SEPARATOR, 0, null);
				api.InsertMenu(hMenu, MAXINT, MF_BYPOSITION | MF_STRING, 3, await GetText("Open in new &tab"));
				api.InsertMenu(hMenu, MAXINT, MF_BYPOSITION | MF_STRING, 4, await GetText("Open in background"));
				api.InsertMenu(hMenu, MAXINT, MF_BYPOSITION | MF_SEPARATOR, 0, null);
				api.InsertMenu(hMenu, MAXINT, MF_BYPOSITION | MF_STRING, 5, await GetText("&Edit"));
				const nVerb = await api.TrackPopupMenuEx(hMenu, TPM_LEFTALIGN | TPM_LEFTBUTTON | TPM_RIGHTBUTTON | TPM_RETURNCMD, pt.x, pt.y, ui_.hwnd, null, null);
				api.DestroyMenu(hMenu);
				switch (nVerb) {
					case 1:
						const Items = await api.CreateObject("FolderItems");
						Items.AddItem(await Sync.AddressBar.GetPath(res[1]));
						api.OleSetClipboard(Items);
						break;
					case 2:
						api.SetclipboardData(await (await Sync.AddressBar.GetPath(res[1])).Path);
						break;
					case 3:
						Navigate(await Sync.AddressBar.GetPath(res[1]), SBSP_NEWBROWSER);
						break;
					case 4:
						Navigate(await Sync.AddressBar.GetPath(res[1]), SBSP_NEWBROWSER | SBSP_ACTIVATE_NOFOCUS);
						break;
					case 5:
						Addons.AddressBar.Exec();
						Addons.AddressBar.Focus();
						break;
				}
			}
		},

		Drag: async function (ev, n) {
			const DataObj = await api.CreateObject("FolderItems");
			DataObj.AddItem(await Sync.AddressBar.GetPath(n));
			DataObj.dwEffect = DROPEFFECT_LINK;
			DoDragDrop(DataObj, DROPEFFECT_LINK | DROPEFFECT_COPY | DROPEFFECT_MOVE);
		},

		Down1: function (ev) {
			Addons.AddressBar.ev = ev;
			const el = document.elementFromPoint(ev.clientX, ev.clientY);
			if (el && /^addressbar(\d+)_$/.test(el.id)) {
				Addons.AddressBar.tm = new Date().getTime();
			}
		},

		Up1: function (ev) {
			const ev1 = Addons.AddressBar.ev || {};
			const buttons = ev1.buttons != null ? ev1.buttons : ev1.button;
			const el = document.elementFromPoint(ev.clientX, ev.clientY);
			const res = el && /^addressbar(\d+)_$/.exec(el.id);
			if (Math.abs(ev.screenX - ev1.screenX) < 4 && Math.abs(ev.screenY - ev1.screenY) < 4) {
				if (res) {
					if (buttons & 5) {
						Promise.all([Sync.AddressBar.GetPath(res[1]), GetNavigateFlags()]).then(function (r) {
							Navigate(r[0], r[1] | (buttons & 4 ? SBSP_NEWBROWSER : SBSP_SAMEBROWSER));
						});
						return;
					}
				} else {
					Addons.AddressBar.Exec();
				}
			}
			setTimeout(function () { delete Addons.AddressBar.ev; }, 99);
		},

		SavePos: async function (o) {
			const rc = await api.CreateObject("Array");
			Common.AddressBar.rcItem = rc;
			for (let i = Addons.AddressBar.nLevel; i >= 0; --i) {
				const el = document.getElementById("addressbar" + i);
				if (el && o.id != el.id) rc[i] = await GetRect(el);
			}
		},

		SetRects: async function () {
			const rc = await api.CreateObject("Array");
			Common.AddressBar.rcDrop = rc;
			for (let i = Addons.AddressBar.nLevel; --i >= 0;) {
				const el = document.getElementById("addressbar" + i + "_");
				if (el) rc[i] = await GetRect(el);
			}
		},

		Popup: function (n) {
			if (Addons.AddressBar.CanPopup()) {
				setTimeout(async function (n) {
					const o = document.getElementById("addressbar" + n);
					const pt = GetPos(o, 9);
					MouseOver(o);
					await Addons.AddressBar.SavePos(o);
					FolderMenu.Invoke(await FolderMenu.Open(await Sync.AddressBar.GetPath(n), pt.x, pt.y, null, 1));
				}, 9, n);
			}
		},

		Popup2: async function (o) {
			if (Addons.AddressBar.CanPopup()) {
				const FV = await te.Ctrl(CTRL_FV);
				if (FV) {
					let FolderItem = await FV.FolderItem;
					await FolderMenu.Clear();
					const hMenu = await api.CreatePopupMenu();
					for (let n = 99; !await api.ILIsEmpty(FolderItem) && n--;) {
						FolderItem = await api.ILGetParent(FolderItem);
						await FolderMenu.AddMenuItem(hMenu, FolderItem);
					}
					await Addons.AddressBar.SavePos(o);
					AddEvent("ExitMenuLoop", function () {
						Addons.AddressBar.bLoop = false;
						Common.AddressBar.rcItem = void 0;
					});
					MouseOver(o);
					const pt = GetPos(o, 9);
					const nVerb = await FolderMenu.TrackPopupMenu(hMenu, TPM_LEFTALIGN | TPM_LEFTBUTTON | TPM_RIGHTBUTTON | TPM_RETURNCMD, pt.x, pt.y);
					FolderItem = nVerb ? await FolderMenu.Items[nVerb - 1] : null;
					await FolderMenu.Clear();
					FolderMenu.Invoke(FolderItem);
				}
			}
		},

		Popup3: async function (o) {
			if (Addons.AddressBar.CanPopup()) {
				const pt = GetPos(o, 9);
				FolderMenu.LocationEx(pt.x + o.offsetWidth, pt.y);
			}
		},

		CanPopup: function () {
			if (!Addons.AddressBar.bClose) {
				Addons.AddressBar.bLoop = true;
				Addons.AddressBar.bClose = true;
				AddEvent("ExitMenuLoop", function () {
					Addons.AddressBar.bLoop = false;
					Common.AddressBar.rcItem = void 0;
					Addons.AddressBar.bClose = true;
					clearTimeout(Addons.AddressBar.tid2);
					Addons.AddressBar.tid2 = setTimeout(function () {
						Addons.AddressBar.bClose = false;
					}, 500);

				});
				return true;
			}
			return false;
		},

		ContextMenu: function (o) {
			if (!window.chrome && o.selectionEnd == o.selectionStart) o.select();
		},

		ChangeMenu: function (i) {
			setTimeout(function (i) {
				Addons.AddressBar.bClose = false;
				let el = document.getElementById("addressbar" + i);
				if (el) el.click();
			}, 99, i);
		}
	};

	AddEvent("ChangeView1", async function (Ctrl) {
		try {
			Addons.AddressBar.FolderItem = await Ctrl.FolderItem;
			if (Addons.AddressBar.FolderItem) {
				Addons.AddressBar.Root = await api.ILIsEmpty(Addons.AddressBar.FolderItem);

				try {
					const splitPathResult = await Sync.AddressBar.SplitPath(Addons.AddressBar.FolderItem);
					Addons.AddressBar.SplitPathItems = JSON.parse(splitPathResult || "[]");
				} catch (e) {
					try {
						const name = GetFolderItemName(Addons.AddressBar.FolderItem);
						Addons.AddressBar.SplitPathItems = [{ next: false, name: name }];
					} catch (e2) { Addons.AddressBar.SplitPathItems = []; }
				}
				await Addons.AddressBar.Arrange();
			}

			// Update Address Bar Text
			try {
				if (document.F && document.F.addressbar) {
					let path = await Ctrl.FolderItem.Path;

					// 1. Handle Drive Omission
					if (Addons.AddressBar.OmitDrive && Addons.AddressBar.VirtualRoot) {
						const drivePrefix = Addons.AddressBar.OmitDrive + ":";
						if (path.toUpperCase().indexOf(drivePrefix) === 0) {
							let subPath = path.substring(2);
							subPath = subPath.replace(/^[\\\/]+/, "");
							path = Addons.AddressBar.VirtualRoot + subPath;
						}
					}

					// 2. Handle Per-Drive Separator
					const separator = Addons.AddressBar.GetSeparator(await Ctrl.FolderItem.Path);
					if (separator !== "\\") {
						path = path.replace(/\\/g, separator);
					}

					document.F.addressbar.value = path;
				}
			} catch (e) {
				if (document.F && document.F.addressbar) {
					document.F.addressbar.value = api.GetDisplayNameOf(await Ctrl.FolderItem, SHGDN_FORADDRESSBAR | SHGDN_FORPARSING) || "";
				}
			}

			const addrImg = document.getElementById("addr_img");
			if (addrImg) addrImg.src = await GetIconImage(Ctrl, CLR_DEFAULT | COLOR_WINDOW);

		} catch (e) { }
	});

	AddEvent("Resize", Addons.AddressBar.Resize);
	AddEvent("SetAddress", function (s) {
		if (document.F && document.F.addressbar) document.F.addressbar.value = s;
	});

	GetAddress = function () {
		return (document.F && document.F.addressbar) ? document.F.addressbar.value : "";
	}

	const strName = item.getAttribute("MenuName") || await GetAddonInfo(Addon_Id).Name;
	if (item.getAttribute("MenuExec")) SetMenuExec("AddressBar", strName, item.getAttribute("Menu"), item.getAttribute("MenuPos"));
	if (item.getAttribute("KeyExec")) SetKeyExec(item.getAttribute("KeyOn"), item.getAttribute("Key"), Addons.AddressBar.Exec, "Async");
	if (item.getAttribute("MouseExec")) SetGestureExec(item.getAttribute("MouseOn"), item.getAttribute("Mouse"), Addons.AddressBar.Exec, "Async");

	AddEvent("Layout", function () {
		let s = item.getAttribute("Width") || "100%";
		if (GetNum(s) == s) s += "px";
		const z = screen.deviceYDPI / 96;
		s = ['<div style="position: relative; overflow: hidden">',
			'<div id="breadcrumbbuttons" class="breadcrumb" style="vertical-align: middle; position: absolute; margin-top:1px; margin-bottom:1px; top:1px; bottom: 1px; left: 1px; padding-left: ', 16 * z + 4, 'px" oncontextmenu="Addons.AddressBar.Popup1(event); return false;" onmousedown="Addons.AddressBar.Down1(event)" onmouseup="return Addons.AddressBar.Up1(event); return false"></div>',
			'<input id="addressbar" type="text" autocomplate="on" list="AddressList" onkeydown="return Addons.AddressBar.KeyDown(event, this)" onfocus="Addons.AddressBar.Focus()" onblur="Addons.AddressBar.Blur()" onresize="Addons.AddressBar.Resize()" oninput="AdjustAutocomplete(this.value)" oncontextmenu="Addons.AddressBar.ContextMenu(this)" style="width: ', EncodeSC(s), '; vertical-align: middle; padding-left: ', 16 * z + 4, 'px; padding-top:2px;padding-bottom:2px; padding-right: 16px">',
			'<div class="breadcrumb"><div id="addressbarselect" class="button" style="vertical-align: middle; position: absolute; margin-top:1px; margin-bottom:1px; top: 1px; bottom: 1px; " onmouseover="MouseOver(this);" onmouseout="MouseOut()" onclick="Addons.AddressBar.Popup3(this)">', BUTTONS.dropdown, '</div></div>'];

		s.push('<img id="addr_img"');
		if (ui_.IEVer < 8) s.push(' src="', MakeImgSrc("folder:closed"), '"');
		s.push(' onclick="return Addons.AddressBar.Exec();" oncontextmenu="Addons.AddressBar.Exec(); return false;" ondragstart="Addons.AddressBar.Drag(event, 0); return false;" draggable="true"');
		s.push(' style="position: absolute; left: 4px; top:', 2 * z, 'px; width: ', 16 * z, 'px; height: ', 16 * z, 'px; z-index: 3; border: 0px"></div>');

		SetAddon(Addon_Id, Default, s, "middle");
	});

	Common.AddressBar = await api.CreateObject("Object");
	Common.AddressBar.MenuExec = item.getAttribute("MenuExec");
	Common.AddressBar.strName = item.getAttribute("MenuName") || await GetAddonInfo(Addon_Id).Name;
	Common.AddressBar.nPos = GetNum(item.getAttribute("MenuPos"));

	AddTypeEx("Add-ons", "Address Bar", Addons.AddressBar.Exec);
	$.importScript("addons\\" + Addon_Id + "\\sync.js");
} else {
	SetTabContents(0, "General", await ReadTextFile("addons\\" + Addon_Id + "\\options.html"));
}
