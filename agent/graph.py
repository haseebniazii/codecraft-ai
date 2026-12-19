import re
import time

from dotenv import load_dotenv
from langchain_core.globals import set_verbose, set_debug
from langchain_groq.chat_models import ChatGroq
from langgraph.constants import END
from langgraph.graph import StateGraph
from langgraph.prebuilt import create_react_agent

from agent.prompts import *
from agent.states import *
from agent.tools import write_file, read_file, get_current_directory, list_files

_ = load_dotenv()

set_debug(False)
set_verbose(False)

llm = ChatGroq(
    model="openai/gpt-oss-120b",
    temperature=0,
    max_tokens=4096,
    reasoning_effort="low",
)


def _is_rate_limit(exc: Exception) -> bool:
    text = str(exc).lower()
    return getattr(exc, "status_code", None) == 429 or "rate limit" in text or " 429 " in text


def _rate_wait(exc: Exception, default: float = 10.0) -> float:
    """Read the wait time that Groq reports (e.g. 'try again in 5.73s')."""
    match = re.search(r"try again in ([\d.]+)s", str(exc))
    if match:
        return float(match.group(1)) + 1.0
    return default


def call_with_retry(fn, retries: int = 5):
    """Run an LLM call. On rate limit or bad tool JSON, wait and try again."""
    last_error = None
    for _ in range(retries):
        try:
            return fn()
        except Exception as e:
            last_error = e
            msg = str(e)
            if _is_rate_limit(e):
                time.sleep(_rate_wait(e))
            elif "tool_use_failed" in msg or "Failed to parse tool call" in msg:
                time.sleep(1.0)
            else:
                raise
    raise last_error


def structured_call(schema, prompt: str):
    """Call the model with structured output and handle retries."""
    resp = call_with_retry(lambda: llm.with_structured_output(schema).invoke(prompt))
    if resp is None:
        raise ValueError("Model returned an empty response.")
    return resp


def planner_agent(state: dict) -> dict:
    """Converts user prompt into a structured Plan."""
    user_prompt = state["user_prompt"]
    resp = structured_call(Plan, planner_prompt(user_prompt))
    return {"plan": resp}


def architect_agent(state: dict) -> dict:
    """Creates TaskPlan from Plan."""
    plan: Plan = state["plan"]
    resp = structured_call(TaskPlan, architect_prompt(plan=plan.model_dump_json()))

    resp.plan = plan
    print(resp.model_dump_json())
    return {"task_plan": resp}


def coder_agent(state: dict) -> dict:
    """LangGraph tool-using coder agent."""
    coder_state: CoderState = state.get("coder_state")
    if coder_state is None:
        coder_state = CoderState(task_plan=state["task_plan"], current_step_idx=0)

    steps = coder_state.task_plan.implementation_steps
    if coder_state.current_step_idx >= len(steps):
        return {"coder_state": coder_state, "status": "DONE"}

    current_task = steps[coder_state.current_step_idx]
    existing_content = read_file.run(current_task.filepath)

    system_prompt = coder_system_prompt()
    user_prompt = (
        f"Task: {current_task.task_description}\n"
        f"File: {current_task.filepath}\n"
        f"Existing content:\n{existing_content}\n"
        "Use write_file(path, content) to save your changes."
    )

    coder_tools = [read_file, write_file, list_files, get_current_directory]
    react_agent = create_react_agent(llm, coder_tools)

    call_with_retry(
        lambda: react_agent.invoke(
            {"messages": [{"role": "system", "content": system_prompt},
                          {"role": "user", "content": user_prompt}]}
        )
    )

    coder_state.current_step_idx += 1
    return {"coder_state": coder_state}


graph = StateGraph(dict)

graph.add_node("planner", planner_agent)
graph.add_node("architect", architect_agent)
graph.add_node("coder", coder_agent)

graph.add_edge("planner", "architect")
graph.add_edge("architect", "coder")
graph.add_conditional_edges(
    "coder",
    lambda s: "END" if s.get("status") == "DONE" else "coder",
    {"END": END, "coder": "coder"}
)

graph.set_entry_point("planner")
agent = graph.compile()
if __name__ == "__main__":
    result = agent.invoke({"user_prompt": "Build a colourful modern todo app in html css and js"},
                          {"recursion_limit": 100})
    print("Final State:", result)
