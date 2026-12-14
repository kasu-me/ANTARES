const CURRENT_URL = new URL(location.href);
const CURRENT_HOST = CURRENT_URL.host;

//ボタンの無効化
function makeButtonDisable(button) {
	button.classList.add("disabled");
	button.setAttribute("tabindex", "-1");
}

//ボタンの有効化
function makeButtonActive(button) {
	button.classList.remove("disabled");
	button.removeAttribute("tabindex");
}

//JSONとして有効かどうか判定
function isValidJson(text) {
	try {
		JSON.parse(text)
	} catch (e) {
		return false;
	}
	return true;
}

window.addEventListener("load", () => {
	//ローディング画面
	const loading = document.getElementById("loading");
	//メッセージ欄
	const messageArea = document.getElementById("message-area");

	//IPアドレスを表示する場所
	const nsIPArea = document.getElementById("NS-IP");
	//ステータスを表示する場所
	const nsStatusArea = document.getElementById("NS-Status");
	//接続人数を表示する場所
	const nsClientsListCount = document.getElementById("NS-Clients-count");
	//クライアントリストを表示する場所
	const nsClientsListArea = document.getElementById("NS-Clients-list");

	//Pakファイルダウンロードボタン
	const pakDownloadButton = document.getElementById("pak-download-link");
	//Pakバージョンを表示する場所
	const pakVersion = document.getElementById("pak-version");
	//再起動コマンド送信ボタン
	const rebootButton = document.getElementById("reboot-button");
	//保存コマンド送信ボタン
	const saveButton = document.getElementById("save-button");
	//再読み込みボタン
	const reloadButton = document.getElementById("reload-button");
	//強制停止コマンド送信ボタン
	const killButton = document.getElementById("kill-button");
	//管理者モードか否か(強制停止モードが存在するか否かで判定)
	const isAdminMode = killButton == null ? false : true;
	//pak追加申請ダイアログ表示ボタン
	const pakAddDialogOpenButton = document.getElementById("pak-add-dialog-open-button");
	//ファイル情報保持用のinput要素
	const inputFileBox = document.getElementById("input-file");
	//ファイル情報送信用のinput要素[type=submit]
	const pakAddSubmitButton = document.getElementById("pak-add-file-submit");
	//ファイル情報送信用のform要素
	const pakAddForm = document.getElementById("pak-add-file");
	//申請受理済pak一覧ダイアログ表示ボタン
	const pakAddListButton = document.getElementById("pak-add-list-button");

	//Pak追加申請ダイアログ

	//ファイル追加ボタン
	const fileAddButton = document.getElementById("file-add-button");
	//説明入力ボックス
	const addPakDescriptionBox = document.getElementById("add-pak-description-box");
	//選択したファイル名を表示する場所
	const addedFileNameDisplayArea = document.getElementById("added-file-name-display-area");
	//ファイル送信時エラーの表示場所
	const pakAddMessageArea = document.getElementById("pak-add-message-area");

	//申請受理済Pakファイル一覧ダイアログ

	//pakが存在しない場合のメッセージを表示する場所
	const pakNotExistsMessageArea = document.getElementById("pak-not-exists-message-area");
	//申請受理済pak一覧テーブル
	const pakAddListTable = document.getElementById("pak-add-list-table");
	//申請受理済pak一覧ダイアログ内のメッセージ表示場所
	const pakAddListMessageArea = document.getElementById("pak-add-list-message-area");
	//ステータスフィルターを表示する場所
	const pakStatusFilterArea = document.getElementById("pak-status-filter");
	//表示対象外とするステータス(デフォルトでは反映済みを非表示)
	const hiddenPakStatuses = new Set(["applied"]);
	//直近に取得した申請一覧
	let pakRequestData = { statuses: [], list: [] };

	function sendSimpleHttpRequest(url, method, body, successCallback, failedCallback) {
		const option = {
			method: method,
			headers: {
				"Accept": "application/json"
			}
		};
		if (method != "GET") {
			option.body = body;
		}
		fetch(url, option).then(response => {
			if (response.ok) {
				response.text().then(successCallback);
			} else {
				response.text().then(
					text => {
						failedCallback(response.status, text)
					}
				);
			}
		}).catch(error => {
			showMessage(`通信に失敗しました。ネットワークの状態を確認してください。(エラー内容:${error})`, "error");

			//ローディング画面を終了する
			loading.classList.add("off");

			//リロードボタンを有効化し、それ以外のボタンを無効化する
			makeButtonActive(reloadButton);
			reloadButton.classList.remove("rotating");
			makeButtonDisable(saveButton);
			makeButtonDisable(rebootButton);
			//本体の応答がないせいで通信失敗している可能性があるため、強制停止ボタンは無効化しない
			killButton?.classList?.remove("disabled");
		});
	}

	//nettoolからclients情報を取得
	function sendGetClientsRequestToNettool() {
		nsStatusArea.parentNode.classList.remove("is-dead");
		nsStatusArea.parentNode.classList.remove("is-maintenance");
		nsStatusArea.classList.remove("icon-bef");
		nsStatusArea.innerText = "取得中...";
		makeButtonDisable(reloadButton);
		reloadButton.classList.add("rotating");
		nsClientsListArea.innerHTML = "";
		nsClientsListCount.innerText = "";
		loading.classList.remove("off");

		//apiにリクエストを送信
		sendSimpleHttpRequest(`https://${CURRENT_HOST}/api/get/clients`, "GET", null, (text) => {
			const result = JSON.parse(text);

			//接続先欄に値を投入
			nsIPArea.innerText = result.ip;

			//接続者数欄に値を投入
			nsClientsListCount.innerText = `${result.clients.length}名が接続中`;

			//死活状態判定
			if (result.healthStatus == "alive") {
				//稼働中の場合
				nsStatusArea.innerText = "稼働中";
				nsStatusArea.classList.add("icon-bef");
				nsStatusArea.setAttribute("icon", "");
				makeButtonActive(saveButton);
				makeButtonDisable(rebootButton);
				killButton?.classList?.remove("disabled");

				//接続者
				result.clients.forEach(client => {
					const li = document.createElement("li");
					li.innerText = client;
					nsClientsListArea.append(li);
				});
			} else if (result.healthStatus == "dead") {
				//停止中の場合
				nsStatusArea.innerText = "停止中";
				nsStatusArea.classList.add("icon-bef");
				nsStatusArea.setAttribute("icon", "");
				nsStatusArea.parentNode.classList.add("is-dead");
				makeButtonDisable(saveButton);
				makeButtonActive(rebootButton);
				if (isAdminMode) {
					makeButtonDisable(killButton);
				}
			} else if (result.healthStatus == "maintenance") {
				//メンテナンス中の場合
				nsStatusArea.innerText = "メンテナンス中";
				nsStatusArea.classList.add("icon-bef");
				nsStatusArea.setAttribute("icon", "");
				nsStatusArea.parentNode.classList.add("is-maintenance");
				makeButtonDisable(saveButton);
				makeButtonDisable(rebootButton);
				if (isAdminMode) {
					makeButtonDisable(killButton);
				}
			}

			//pakダウンロードボタンに値を設定し有効化
			pakDownloadButton.href = result.pakLink;
			makeButtonActive(pakDownloadButton);
			pakVersion.innerText = result.pakVersion;

			//ローディング画面を終了しリロードボタンを有効化
			loading.classList.add("off");
			makeButtonActive(reloadButton);
			reloadButton.classList.remove("rotating");
		}, (status, text) => {
			judgeByHTTPStatus(status, text);
		});
	}

	//最新の情報に更新
	reloadButton.addEventListener("click", () => {
		clearMessage();
		sendGetClientsRequestToNettool();
	});

	//NS再起動
	rebootButton.addEventListener("click", () => {
		loading.classList.remove("off");
		makeButtonDisable(rebootButton);
		sendSimpleHttpRequest(`https://${CURRENT_HOST}/api/post/reboot/`, "POST", null, (text) => {
			//サーバの起動処理が終わるまで10秒待つ
			//(起動前にsendGetCklientsRequestToNettoolを送るとタイムアウトする可能性があるため)
			setTimeout(() => {
				makeButtonActive(saveButton);
				loading.classList.add("off");
				sendGetClientsRequestToNettool();
			}, 10000);
		}, (status, text) => {
			judgeByHTTPStatus(status, text);
		});
		//サーバの起動処理と並行して、Discordへのお知らせ投稿を行う
		sendSimpleHttpRequest(`https://${CURRENT_HOST}/api/post/updatecheck/`, "POST", null, (text) => {
			const count = JSON.parse(text).length;
			if (count > 0) {
				showMessage(`Discordに更新内容のお知らせを投稿しました。(アップデート数:${count}件)`, "info");
			}
		}, (status, text) => {
			judgeByHTTPStatus(status, text);
		});
	});

	//保存コマンド送信
	saveButton.addEventListener("click", () => {
		loading.classList.remove("off");
		makeButtonDisable(saveButton);
		sendSimpleHttpRequest(`https://${CURRENT_HOST}/api/post/save/`, "POST", null, (text) => {
			makeButtonActive(saveButton);
			loading.classList.add("off");
		}, (status, text) => {
			judgeByHTTPStatus(status, text);
		});
	});

	//サーバを強制終了(管理者によるログイン時のみ)
	killButton?.addEventListener("click", () => {
		if (!isAdminMode) return;
		loading.classList.remove("off");
		makeButtonDisable(killButton);
		const confirmResult = confirm("本当に強制停止してもよろしいですか？サーバを停止すると全ての接続ユーザに影響し、データが失われる可能性があります。");
		if (confirmResult) {
			sendSimpleHttpRequest(`https://${CURRENT_HOST}/api/post/kill/`, "POST", null, (text) => {
				makeButtonActive(killButton);
				loading.classList.add("off");
				sendGetClientsRequestToNettool();
			}, (status, text) => {
				judgeByHTTPStatus(status, text);
			});
		} else {
			makeButtonActive(killButton);
			loading.classList.add("off");
		}
	});

	//ファイル追加ダイアログを定義
	new Dialog("pakAddDialog", `Pak追加申請`, document.querySelectorAll("#dialog-content>.pak-add-dialog>*"), [{ "content": "申請", "event": `Dialog.list.pakAddDialog.functions.sendForm();`, "icon": "", "class": "icon-bef", "id": "application-button" }, { "content": "キャンセル", "event": `Dialog.list.pakAddDialog.off();`, "icon": "", "class": "icon-bef red" }], {
		display: () => {
			inputFileBox.value = "";
			addPakDescriptionBox.value = "";
			addPakDescriptionBox.classList.remove("has-error");
			addedFileNameDisplayArea.innerText = "ファイルが選択されていません";
			makeButtonDisable(applicationButton);
			pakAddMessageArea.innerHTML = "";
			Dialog.list.pakAddDialog.on();
		},
		sendForm: () => {
			pakAddSubmitButton.click();
		}
	}, true);
	const applicationButton = Dialog.list.pakAddDialog.buttons.querySelector("#application-button");

	//Pak追加申請ダイアログを開く
	pakAddDialogOpenButton.addEventListener("click", () => {
		Dialog.list.pakAddDialog.functions.display();
	});

	//ファイル選択ダイアログを開く
	fileAddButton.addEventListener("click", () => {
		inputFileBox.click();
	});
	inputFileBox.addEventListener("change", () => {
		const fileName = inputFileBox.files[0]?.name;
		addedFileNameDisplayArea.innerText = fileName ?? "ファイルが選択されていません";
		if (fileName == null) {
			makeButtonDisable(applicationButton);
		} else {
			makeButtonActive(applicationButton);
		}
	});

	//ファイル送信
	pakAddForm.addEventListener("submit", (e) => {
		e.preventDefault();
		loading.classList.remove("off");
		makeButtonDisable(applicationButton);
		addPakDescriptionBox.classList.remove("has-error");

		const formData = new FormData();
		formData.append("description", addPakDescriptionBox.value);
		formData.append("uploadfile", inputFileBox.files[0]);
		sendSimpleHttpRequest(`https://${CURRENT_HOST}/api/post/addpak/`, "POST", formData, (text) => {
			loading.classList.add("off");
			makeButtonActive(applicationButton);
			showMessage(`Pak追加申請を送信しました。(対象ファイル:${inputFileBox.files[0].name})`, "info");
			Dialog.list.pakAddDialog.off();
		}, (status, text) => {
			judgeByHTTPStatus(status, text, true, pakAddMessageArea);
			makeButtonActive(applicationButton);
			if (status == 400 && JSON.parse(text).message.startsWith("説明")) {
				addPakDescriptionBox.classList.add("has-error");
				addPakDescriptionBox.focus();
			}
		});

	});

	//申請受理済Pak一覧ダイアログを定義
	new Dialog("pakAddListDialog", `申請受理済Pak一覧`, document.querySelectorAll("#dialog-content>.pak-add-list-dialog>*"), [{ "content": "OK", "event": `Dialog.list.pakAddListDialog.off();`, "icon": "", "class": "icon-bef" }], {
		display: (text) => {
			pakRequestData = JSON.parse(text);
			pakAddListMessageArea.innerHTML = "";
			renderPakStatusFilter();
			renderPakAddListTable();
			Dialog.list.pakAddListDialog.on();
		}
	}, true);

	//ステータスコードから表示名を取得
	function getPakStatusLabel(statusCode) {
		return pakRequestData.statuses.find(status => status.code == statusCode)?.label ?? statusCode;
	}

	//ステータスフィルターを描画
	function renderPakStatusFilter() {
		pakStatusFilterArea.querySelectorAll(".pak-status-filter-item").forEach(item => item.remove());
		pakRequestData.statuses.forEach(status => {
			const template = document.querySelector("template").content.cloneNode(true);
			const item = template.querySelector(".pak-status-filter-item");
			const checkbox = item.querySelector("input");
			checkbox.checked = !hiddenPakStatuses.has(status.code);
			checkbox.addEventListener("change", () => {
				if (checkbox.checked) {
					hiddenPakStatuses.delete(status.code);
				} else {
					hiddenPakStatuses.add(status.code);
				}
				renderPakAddListTable();
			});
			const count = pakRequestData.list.filter(addedPakData => addedPakData.status == status.code).length;
			item.querySelector("span").innerText = `${status.label}(${count})`;
			pakStatusFilterArea.append(item);
		});
	}

	//申請一覧テーブルを描画(フィルターで非表示にしたステータスは除外)
	function renderPakAddListTable() {
		pakAddListTable.innerHTML = "";
		const template = document.querySelector("template").content.cloneNode(true);
		pakAddListTable.append(template.querySelector("thead"));
		const displayedList = pakRequestData.list.filter(addedPakData => !hiddenPakStatuses.has(addedPakData.status));
		displayedList.forEach((addedPakData, i) => {
			const tr = template.querySelector("tr.pak-list").cloneNode(true);
			tr.querySelector(".number").innerText = i + 1;
			tr.querySelector(".file-name").innerText = addedPakData.fileName;
			tr.querySelector(".description").innerText = addedPakData.description;
			tr.querySelector(".author").innerText = addedPakData.author;
			tr.querySelector(".requested-at").innerText = addedPakData.requestedAt ?? "-";
			tr.dataset.status = addedPakData.status;

			const statusCell = tr.querySelector(".status");
			if (isAdminMode) {
				//管理者はプルダウンでステータスを変更できる
				const select = document.createElement("select");
				select.classList.add("pak-status-select");
				pakRequestData.statuses.forEach(status => {
					const option = document.createElement("option");
					option.value = status.code;
					option.innerText = status.label;
					select.append(option);
				});
				select.value = addedPakData.status;
				select.addEventListener("change", () => {
					updatePakStatus(addedPakData, select);
				});
				statusCell.append(select);
			} else {
				const label = document.createElement("span");
				label.classList.add("pak-status-label");
				label.innerText = getPakStatusLabel(addedPakData.status);
				statusCell.append(label);
			}

			const deleteButton = tr.querySelector(".controll button.delete-button");
			deleteButton.addEventListener("click", () => {
				if (confirm(`本当に申請を取り下げてよろしいですか？この操作は取り消せません。(対象ファイル:${addedPakData.fileName})`)) {
					deletePakList(addedPakData.fileName, deleteButton);
				}
			});
			pakAddListTable.append(tr);
		});
		pakNotExistsMessageArea.innerHTML = "";
		if (pakRequestData.list.length == 0) {
			pakNotExistsMessageArea.innerText = `現在、申請されているPakファイルはありません`;
			pakAddListTable.classList.add("not-displayed");
		} else if (displayedList.length == 0) {
			pakNotExistsMessageArea.innerText = `選択したステータスの申請はありません`;
			pakAddListTable.classList.add("not-displayed");
		} else {
			pakAddListTable.classList.remove("not-displayed");
		}
	}

	//ステータス変更(管理者によるログイン時のみ)
	function updatePakStatus(addedPakData, select) {
		if (!isAdminMode) return;
		const newStatus = select.value;
		select.disabled = true;
		loading.classList.remove("off");
		const formData = new FormData();
		formData.append("id", addedPakData.id);
		formData.append("status", newStatus);
		sendSimpleHttpRequest(`https://${CURRENT_HOST}/api/post/updatepakstatus/`, "POST", formData, (text) => {
			loading.classList.add("off");
			addedPakData.status = newStatus;
			pakAddListMessageArea.innerHTML = "";
			showMessage(`ステータスを「${getPakStatusLabel(newStatus)}」に変更しました。(対象ファイル:${addedPakData.fileName})`, "info", pakAddListMessageArea);
			renderPakStatusFilter();
			renderPakAddListTable();
		}, (status, text) => {
			select.value = addedPakData.status;
			select.disabled = false;
			pakAddListMessageArea.innerHTML = "";
			judgeByHTTPStatus(status, text, true, pakAddListMessageArea);
		});
	}

	//申請受理済Pak一覧ダイアログを開く
	pakAddListButton.addEventListener("click", () => {
		makeButtonDisable(pakAddListButton);
		loading.classList.remove("off");
		sendSimpleHttpRequest(`https://${CURRENT_HOST}/api/get/paklist`, "GET", null, (text) => {
			makeButtonActive(pakAddListButton);
			loading.classList.add("off");
			Dialog.list.pakAddListDialog.functions.display(text);
		}, (status, text) => {
			judgeByHTTPStatus(status, text);
			makeButtonActive(pakAddListButton);
		});
	});

	//申請取り下げ
	function deletePakList(fileName, deleteButton) {
		makeButtonDisable(deleteButton);
		loading.classList.remove("off");
		const formData = new FormData();
		formData.append("fileName", fileName);
		sendSimpleHttpRequest(`https://${CURRENT_HOST}/api/post/deletepak/`, "POST", formData, (text) => {
			showMessage(`Pak追加申請を取り下げました。(対象ファイル:${fileName})`, "info");
			makeButtonActive(deleteButton);
			loading.classList.add("off");
			Dialog.list.pakAddListDialog.off();
		}, (status, text) => {
			judgeByHTTPStatus(status, text);
			makeButtonActive(deleteButton);
			Dialog.list.pakAddListDialog.off();
		});
	}

	//HTTPステータスコードによる処理振り分け
	function judgeByHTTPStatus(httpStatus, messageJSON, isNotAllDisableButtons, target) {
		const messageObject = (messageJSON !== undefined || messageJSON !== null) ? ((isValidJson(messageJSON) && JSON.parse(messageJSON).message != undefined) ? JSON.parse(messageJSON) : null) : null;
		if (messageObject === null) {
			switch (httpStatus) {
				case 401:
					//認証エラー
					showMessage(`認証に失敗しました。ログインし直してください。(HTTPステータスコード:${httpStatus})`, "error", target);
					break;
				case 500:
					//サーバエラー
					showMessage(`サーバでエラーが発生しました。時間をおいて再度お試しください。解決しない場合、管理者に連絡してください。(HTTPステータスコード:${httpStatus})`, "error", target);
					break;
				case 400:
					//Bad Requestエラー
					showMessage(`リクエストが不正です。(HTTPステータスコード:${httpStatus})`, "error", target);
					break;
				case 413:
					//Content Too Largeエラー
					showMessage(`ファイルのサイズが大きすぎます。(HTTPステータスコード:${httpStatus})`, "error", target);
					break;
				default:
					//その他のエラー
					showMessage(`予期しないエラーが発生しました。管理者に連絡してください。(HTTPステータスコード:${httpStatus})`, "error", target);
					break;
			}
		} else {
			showMessage(`${messageObject.message}(HTTPステータスコード:${httpStatus})`, messageObject.type, target);
		}
		//ローディング画面を終了する
		loading.classList.add("off");
		//リロードボタンを有効化し、それ以外のボタンを無効化する
		makeButtonActive(reloadButton);
		reloadButton.classList.remove("rotating");
		if (!isNotAllDisableButtons) {
			makeButtonDisable(saveButton);
			makeButtonDisable(rebootButton);
			makeButtonDisable(killButton);
		}
	}

	//メッセージ表示
	function showMessage(message, messageType, target) {
		target = target ?? messageArea;

		const template = document.querySelector("template").content.cloneNode(true);

		const messageDiv = template.querySelector(".message");
		messageDiv.classList.add(`message-${messageType}`);

		const messageContent = messageDiv.querySelector(".message-content");
		messageContent.innerText = message;

		const closeButton = messageDiv.querySelector(".message-close-button")
		closeButton.addEventListener("click", () => {
			messageDiv.remove();
		});

		target.append(messageDiv);
	}

	//メッセージをクリア
	function clearMessage() {
		messageArea.innerHTML = "";
	}

	//初回起動時に情報を取得
	sendGetClientsRequestToNettool();
});